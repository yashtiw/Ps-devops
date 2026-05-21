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

  // Test Case 2: Verify API Gateway is created with the correct RestApi Name
  template.hasResourceProperties('AWS::ApiGateway::RestApi', {
    Name: 'FreshAgentApi'
  });

  // Test Case 3: Verify the API Gateway uses a Proxy Resource ({proxy+}) to catch all routes
  template.hasResourceProperties('AWS::ApiGateway::Resource', {
    PathPart: '{proxy+}'
  });

  // Test Case 4: Verify that ANY HTTP method is allowed on the proxy resource root
  template.hasResourceProperties('AWS::ApiGateway::Method', {
    HttpMethod: 'ANY',
    AuthorizationType: 'NONE'
  });
});
