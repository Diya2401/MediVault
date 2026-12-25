"""AWS CDK v2 entry point for MediVault (default region: ap-south-1 Mumbai)."""

from __future__ import annotations

import os

import aws_cdk as cdk

from stacks.api_stack import MediVaultApiStack
from stacks.auth_stack import MediVaultAuthStack
from stacks.data_stack import MediVaultDataStack
from stacks.web_stack import MediVaultWebStack

app = cdk.App()

region = app.node.try_get_context("awsRegion") or os.environ.get("AWS_REGION", "ap-south-1")
account = os.environ.get("CDK_DEFAULT_ACCOUNT") or os.environ.get("AWS_ACCOUNT_ID")
env = cdk.Environment(account=account, region=region) if account else None

data_stack = MediVaultDataStack(app, "MediVaultDataStack", env=env)
auth_stack = MediVaultAuthStack(app, "MediVaultAuthStack", env=env)
api_stack = MediVaultApiStack(
    app,
    "MediVaultApiStack",
    data_stack=data_stack,
    auth_stack=auth_stack,
    env=env,
)
MediVaultWebStack(app, "MediVaultWebStack", env=env)

app.synth()
