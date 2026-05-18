const cdk = require('aws-cdk-lib');
const lambda = require('aws-cdk-lib/aws-lambda');
const apigateway = require('aws-cdk-lib/aws-apigateway');

class LambdaGatewayStack extends cdk.Stack {
  constructor(scope, id, props) {
    super(scope, id, props);

    const helloLambda = new lambda.Function(this, 'HelloHandler', {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromAsset('lambda'),
      handler: 'index.handler',
      memorySize: 256,
      timeout: cdk.Duration.seconds(10),
    });

    new apigateway.LambdaRestApi(this, 'ApiGateway', {
      handler: helloLambda,
      proxy: true,
      restApiName: 'LambdaGatewayApi',
      description: 'API Gateway endpoint for the Lambda function',
    });
  }
}

module.exports = { LambdaGatewayStack };
