#!/usr/bin/env node
const cdk = require('aws-cdk-lib');
const { LambdaGatewayStack } = require('../lib/lambda-gateway-upload-to-github-stack');

const app = new cdk.App();
new LambdaGatewayStack(app, 'LambdaGatewayStack');
