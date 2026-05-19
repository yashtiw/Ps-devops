import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import * as LambdaGateway from '../lib/lambda-gateway-upload-to-github-stack';

test('Verify Fresh Agent Infrastructure Setup on Node 24', () => {
  const app = new cdk.App();
  const stack = new LambdaGateway.LambdaGatewayStack(app, 'MyFreshStack');
  const template = Template.fromStack(stack);

  template.hasResourceProperties('AWS::Lambda::Function', {
    Handler: 'handlers/lambda.handler', // Updated path match
    Runtime: 'nodejs24.x'
  });

  template.resourceCountIs('AWS::ApiGateway::RestApi', 1);
});