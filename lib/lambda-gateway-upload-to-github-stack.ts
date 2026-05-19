import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import { Construct } from 'constructs';

export class LambdaGatewayStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1. Define your Lambda function using the Node.js 24 runtime
    const agentLambda = new lambda.Function(this, 'FreshAgentLambda', {
      runtime: (lambda.Runtime as any).NODEJS_24_X || new lambda.Runtime('nodejs24.x', lambda.RuntimeFamily.NODEJS),
      code: lambda.Code.fromAsset('src'), // Changed from '.' to 'src'
      handler: 'handlers/lambda.handler',  // Path is now relative to the inside of the 'src' folder
    });

    // 2. Connect it to an API Gateway REST API
    new apigateway.LambdaRestApi(this, 'FreshAgentApi', {
      handler: agentLambda,
    });
  }
}