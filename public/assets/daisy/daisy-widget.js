(() => {
  'use strict';

  const config = window.MOF_DAISY;
  const root = document.getElementById('mof-daisy');
  if (!config || !root) {
    return;
  }

  const STORAGE_KEY = 'mofDaisyVisitor';
  const OPEN_HASH = '#talk-to-daisy';
  const OPEN_SELECTOR = `[data-daisy-open], a[href$="${OPEN_HASH}"]`;
  const NAME_PATTERN = /^\p{L}[\p{L}\p{M}'’ .-]*$/u;
  const US_PHONE_PATTERN = /^[2-9]\d{2}[2-9]\d{6}$/;

  const COPY = {
    nameInvalid: 'Please enter your name.',
    phoneInvalid: 'Please enter a 10-digit US phone number.',
    tooManyAttempts: 'Too many attempts. Please wait a few minutes and try again.',
    saving: 'One moment…',
    ready: 'Press Start call, then allow microphone access when your browser asks.',
    connecting: 'Connecting you to Daisy…',
    live: 'Connected. Go ahead and talk.',
    speaking: 'Daisy is speaking…',
    listening: 'Daisy is listening…',
    ended: 'Call ended. You can start another call any time.',
    micBlocked: 'Your browser is blocking the microphone. Allow microphone access for this site, then press Start call again.',
    noMic: 'This browser cannot use a microphone here. Please try another browser.',
    failed: `We could not connect you to Daisy. Please try again, or call us at ${config.supportPhone}.`,
    backToCall: 'Back to your call',
    launcher: 'Talk to Daisy',
  };

  const launcher = root.querySelector('.mof-daisy__launcher');
  const launcherLabel = root.querySelector('.mof-daisy__launcher-label');
  const panel = root.querySelector('.mof-daisy__panel');
  const closeButton = root.querySelector('.mof-daisy__close');
  const form = root.querySelector('.mof-daisy__form');
  const nameInput = form.elements.name;
  const phoneInput = form.elements.phone;
  const trapInput = form.elements.company_website;
  const formError = root.querySelector('.mof-daisy__error');
  const continueButton = root.querySelector('.mof-daisy__continue');
  const callArea = root.querySelector('.mof-daisy__call');
  const greeting = root.querySelector('.mof-daisy__greeting');
  const statusText = root.querySelector('.mof-daisy__status');
  const startButton = root.querySelector('.mof-daisy__start');
  const muteButton = root.querySelector('.mof-daisy__mute');
  const endButton = root.querySelector('.mof-daisy__end');
  const editButton = root.querySelector('.mof-daisy__edit');

  let visitor = null;
  let callState = 'idle';
  let vapiPromise = null;

  const toUsPhoneDigits = (value) => {
    const digits = value.replace(/\D/g, '');
    const national = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
    return US_PHONE_PATTERN.test(national) ? national : null;
  };

  const formatPhone = (digits) => `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;

  const cleanName = (value) => {
    const name = value.trim().replace(/\s+/g, ' ');
    return name.length >= 2 && name.length <= 100 && NAME_PATTERN.test(name) ? name : null;
  };

  // Remembered for this browser tab only, so a visitor who moves to another page is not asked twice.
  const readVisitor = () => {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY));
      return saved && cleanName(saved.name) && toUsPhoneDigits(saved.phone) ? saved : null;
    } catch (error) {
      return null;
    }
  };

  const rememberVisitor = (value) => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch (error) {
      // Storage can be blocked (private mode). The visitor is simply asked again on the next page.
    }
  };

  const isCallActive = () => callState === 'connecting' || callState === 'live';

  const showFormError = (message, field) => {
    formError.textContent = message;
    nameInput.setAttribute('aria-invalid', String(field === nameInput));
    phoneInput.setAttribute('aria-invalid', String(field === phoneInput));
    if (field) {
      field.focus();
    }
  };

  const setCallState = (state, message) => {
    callState = state;
    root.dataset.callState = state;
    statusText.textContent = message || COPY[state] || '';
    const active = isCallActive();
    startButton.hidden = active;
    muteButton.hidden = state !== 'live';
    endButton.hidden = !active;
    editButton.hidden = active;
    launcherLabel.textContent = active && panel.hidden ? COPY.backToCall : COPY.launcher;
  };

  const showForm = () => {
    form.hidden = false;
    callArea.hidden = true;
    if (visitor) {
      nameInput.value = visitor.name;
      phoneInput.value = formatPhone(visitor.phone);
    }
    nameInput.focus();
  };

  const showCallArea = () => {
    form.hidden = true;
    callArea.hidden = false;
    greeting.textContent = `Thanks, ${visitor.name.split(' ')[0]}. Daisy is ready when you are.`;
    setCallState('ready');
  };

  const openPanel = () => {
    panel.hidden = false;
    launcher.setAttribute('aria-expanded', 'true');
    launcherLabel.textContent = COPY.launcher;
    if (callArea.hidden) {
      nameInput.focus();
    } else if (!startButton.hidden) {
      startButton.focus();
    }
  };

  const closePanel = () => {
    panel.hidden = true;
    launcher.setAttribute('aria-expanded', 'false');
    launcherLabel.textContent = isCallActive() ? COPY.backToCall : COPY.launcher;
    launcher.focus();
  };

  // Only network or server failures resolve to "save failed". Bad input and rate limits block the call.
  const saveLead = async (lead) => {
    try {
      const response = await fetch(config.leadUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lead),
      });
      if (response.status === 429) {
        return { blocked: true, message: COPY.tooManyAttempts };
      }
      if (response.status === 400) {
        const body = await response.json().catch(() => ({}));
        return { blocked: true, message: body.message || COPY.phoneInvalid };
      }
      return { blocked: false };
    } catch (error) {
      return { blocked: false };
    }
  };

  const loadVapi = () => {
    if (!vapiPromise) {
      vapiPromise = import(config.sdkUrl).then((module) => {
        // jsDelivr wraps the SDK's CommonJS build, so the class sits one level down.
        const Vapi = module.default.default;
        const vapi = new Vapi(config.publicKey);
        vapi.on('call-start', () => setCallState('live'));
        vapi.on('speech-start', () => setCallState('live', COPY.speaking));
        vapi.on('speech-end', () => setCallState('live', COPY.listening));
        vapi.on('call-end', () => {
          if (callState !== 'error') {
            setCallState('ended');
          }
          muteButton.setAttribute('aria-pressed', 'false');
          muteButton.textContent = 'Mute';
        });
        vapi.on('error', () => {
          if (callState === 'connecting') {
            setCallState('error', COPY.failed);
          }
        });
        return vapi;
      });
      vapiPromise.catch(() => {
        vapiPromise = null;
      });
    }
    return vapiPromise;
  };

  const describeStartFailure = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return COPY.noMic;
    }
    try {
      const permission = await navigator.permissions.query({ name: 'microphone' });
      return permission.state === 'denied' ? COPY.micBlocked : COPY.failed;
    } catch (error) {
      return COPY.failed;
    }
  };

  const startCall = async () => {
    setCallState('connecting');
    try {
      const vapi = await loadVapi();
      const call = await vapi.start(config.assistantId, {
        variableValues: {
          customerName: visitor.name,
          customerPhone: formatPhone(visitor.phone),
        },
      });
      if (!call) {
        setCallState('error', await describeStartFailure());
      }
    } catch (error) {
      setCallState('error', await describeStartFailure());
    }
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = cleanName(nameInput.value);
    if (!name) {
      showFormError(COPY.nameInvalid, nameInput);
      return;
    }
    const phone = toUsPhoneDigits(phoneInput.value);
    if (!phone) {
      showFormError(COPY.phoneInvalid, phoneInput);
      return;
    }
    showFormError('');

    continueButton.disabled = true;
    continueButton.textContent = COPY.saving;
    // Start downloading the voice SDK while the lead saves, so Start call responds right away.
    loadVapi().catch(() => {});
    const result = await saveLead({
      name,
      phone,
      page: `${window.location.origin}${window.location.pathname}`,
      company_website: trapInput.value,
    });
    continueButton.disabled = false;
    continueButton.textContent = 'Continue';

    if (result.blocked) {
      showFormError(result.message);
      return;
    }
    visitor = { name, phone };
    rememberVisitor(visitor);
    showCallArea();
    startButton.focus();
  });

  launcher.addEventListener('click', () => (panel.hidden ? openPanel() : closePanel()));
  closeButton.addEventListener('click', closePanel);
  startButton.addEventListener('click', startCall);
  endButton.addEventListener('click', () => loadVapi().then((vapi) => vapi.stop()));
  muteButton.addEventListener('click', () => {
    loadVapi().then((vapi) => {
      const muted = !vapi.isMuted();
      vapi.setMuted(muted);
      muteButton.setAttribute('aria-pressed', String(muted));
      muteButton.textContent = muted ? 'Unmute' : 'Mute';
    });
  });
  editButton.addEventListener('click', showForm);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) {
      closePanel();
    }
  });

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest(OPEN_SELECTOR);
    if (trigger && !root.contains(trigger)) {
      event.preventDefault();
      openPanel();
    }
  });

  visitor = readVisitor();
  if (visitor) {
    showCallArea();
  }
  if (window.location.hash === OPEN_HASH) {
    openPanel();
  }
})();
