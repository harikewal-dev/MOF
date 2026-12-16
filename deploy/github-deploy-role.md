# IAM role for the GitHub deploy workflow (no AWS keys in GitHub)

The workflow `.github/workflows/deploy-aws.yml` signs in to AWS with GitHub's OIDC token. Create this once:

1. **IAM → Identity providers → Add provider**: OpenID Connect, URL `https://token.actions.githubusercontent.com`, audience `sts.amazonaws.com` (skip if it already exists).
2. **IAM → Roles → Create role → Web identity**: that provider, audience `sts.amazonaws.com`. Name it `mof-cms-github-deploy`.
3. Replace the role's trust policy with:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::<ACCOUNT_ID>:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": { "token.actions.githubusercontent.com:aud": "sts.amazonaws.com" },
      "StringLike": { "token.actions.githubusercontent.com:sub": "repo:harikewal-dev/MOF:environment:staging" }
    }
  }]
}
```

4. Attach this permissions policy (only what a deploy needs):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": "ecr:GetAuthorizationToken", "Resource": "*" },
    { "Effect": "Allow", "Action": ["ecr:BatchCheckLayerAvailability", "ecr:InitiateLayerUpload", "ecr:UploadLayerPart", "ecr:CompleteLayerUpload", "ecr:PutImage", "ecr:BatchGetImage"],
      "Resource": "arn:aws:ecr:<REGION>:<ACCOUNT_ID>:repository/mof-cms" },
    { "Effect": "Allow", "Action": ["ecs:RegisterTaskDefinition", "ecs:DescribeTaskDefinition"], "Resource": "*" },
    { "Effect": "Allow", "Action": ["ecs:UpdateService", "ecs:DescribeServices"],
      "Resource": "arn:aws:ecs:<REGION>:<ACCOUNT_ID>:service/<CLUSTER>/mof-cms-staging" },
    { "Effect": "Allow", "Action": "iam:PassRole",
      "Resource": ["arn:aws:iam::<ACCOUNT_ID>:role/mof-cms-execution-role", "arn:aws:iam::<ACCOUNT_ID>:role/mof-cms-task-role"] }
  ]
}
```

5. In GitHub (**Settings → Environments**) create an environment named `staging`, then under **Settings → Secrets and variables → Actions → Variables** add:

| Variable | Value |
|---|---|
| `AWS_REGION` | e.g. `us-east-2` |
| `AWS_DEPLOY_ROLE_ARN` | `arn:aws:iam::<ACCOUNT_ID>:role/mof-cms-github-deploy` |
| `ECR_REPOSITORY` | `mof-cms` |
| `ECS_CLUSTER` | the cluster name |
| `ECS_SERVICE` | `mof-cms-staging` |
| `AWS_DEPLOY_ENABLED` | `true` (set last, when everything above is ready) |
