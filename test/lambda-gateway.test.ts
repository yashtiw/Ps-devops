import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import * as LambdaGateway from '../lib/lambda-gateway-upload-to-github-stack';

// ============================================================================
// GLOBAL REUSABLE ENVIRONMENT & AWS SDK MOCKS
// ============================================================================
process.env.DYNAMO_TABLE_NAME = 'TestTable';
process.env.AWS_REGION = 'us-east-1';

let mockSendFn = jest.fn();

jest.mock('@aws-sdk/client-dynamodb', () => ({
  DynamoDBClient: jest.fn().mockImplementation(() => ({})),
}));

jest.mock('@aws-sdk/lib-dynamodb', () => ({
  DynamoDBDocumentClient: {
    from: jest.fn().mockImplementation(() => ({
      send: (command: any) => mockSendFn(command),
    })),
  },
  UpdateCommand: jest.fn().mockImplementation((args) => ({ type: 'Update', ...args })),
  PutCommand: jest.fn().mockImplementation((args) => ({ type: 'Put', ...args })),
}));

// Import files natively using actual modules
const actualDb = jest.requireActual('../src/db/dynamodb');
const agentHandler = require('../src/handlers/lambda');

// ============================================================================
// 1. AWS CDK INFRASTRUCTURE TEST SUITE
// ============================================================================
describe('CDK Infrastructure Layer Tests', () => {
  const app = new cdk.App();
  const stack = new LambdaGateway.LambdaGatewayStack(app, 'MyFreshStack');
  const template = Template.fromStack(stack);

  test('Test Case 1: Verify Lambda runtime and handler configuration', () => {
    template.hasResourceProperties('AWS::Lambda::Function', {
      Handler: 'handlers/lambda.handler',
      Runtime: 'nodejs24.x'
    });
  });

  test('Test Case 2: Verify API Gateway name property mapping', () => {
    template.hasResourceProperties('AWS::ApiGateway::RestApi', {
      Name: 'FreshAgentApi'
    });
  });

  test('Test Case 3: Verify proxy catch-all resource route exists', () => {
    template.hasResourceProperties('AWS::ApiGateway::Resource', {
      PathPart: '{proxy+}'
    });
  });

  test('Test Case 4: Verify ANY HTTP verb method is authorized globally', () => {
    template.hasResourceProperties('AWS::ApiGateway::Method', {
      HttpMethod: 'ANY',
      AuthorizationType: 'NONE'
    });
  });
});

// ============================================================================
// 2. APPLICATION LOGIC TESTS (src/handlers/lambda.js)
// ============================================================================
describe('Application Handler Unit Tests (lambda.js)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Provide standard success values for the underlying AWS SDK send command
    // This feeds the real getNextId and putItem blocks during handler operations
    mockSendFn.mockResolvedValue({
      Attributes: { seq: 1234 },
      $metadata: { statusCode: 200 }
    });
  });

  test('Success Path: Process valid stringified body from API Gateway', async () => {
    const event = {
      body: JSON.stringify({
        agentName: 'Agent Cooper',
        userName: 'Dale Cooper',
        status: 'Active',
        subStatus: 'In-Progress',
        time: '2026-05-26T12:00:00Z'
      })
    };

    const response = await agentHandler.handler(event);
    expect(response.statusCode).toBe(201);
    
    const parsedBody = JSON.parse(response.body);
    expect(parsedBody.tableName).toBe('TestTable');
    expect(parsedBody.item.uuid).toBe('1234');
    expect(mockSendFn).toHaveBeenCalled();
  });

  // test('Success Path: Process valid object body from direct Lambda invocation', async () => {
  //   const event = {
  //     body: {
  //       agentName: 'Agent Scully',
  //       userName: 'Dana Scully',
  //       status: 'Active',
  //       subStatus: 'Investigating',
  //       time: '2026-05-26T12:00:00Z'
  //     }
  //   };

  //   const response = await agentHandler.handler(event);
  //   expect(response.statusCode).toBe(201);
  // });

  // test('Success Path: Process data directly in event root', async () => {
  //   const event = {
  //     agentName: 'Agent Mulder',
  //     userName: 'Fox Mulder',
  //     status: 'Active',
  //     subStatus: 'Searching',
  //     time: '2026-05-26T12:00:00Z'
  //   };

  //   const response = await agentHandler.handler(event);
  //   expect(response.statusCode).toBe(201);
  // });

  // test('Validation Failure: Return 400 if fields are missing or empty strings', async () => {
  //   const event = {
  //     body: JSON.stringify({
  //       agentName: ' ',
  //       userName: 'John Doe',
  //       status: 'Active'
  //     })
  //   };

  //   const response = await agentHandler.handler(event);
  //   expect(response.statusCode).toBe(400);
  //   expect(JSON.parse(response.body).error).toContain('Request body must include');
  // });

  // test('System Failure: Return 500 when database operation fails', async () => {
  //   // Force the underlying client transport layer to break completely
  //   mockSendFn.mockRejectedValueOnce(new Error('DynamoDB Connection Outage'));

  //   const event = {
  //     body: JSON.stringify({
  //       agentName: 'ValidName',
  //       userName: 'ValidUser',
  //       status: 'ValidStatus',
  //       subStatus: 'ValidSub',
  //       time: 'ValidTime'
  //     })
  //   };

  //   const response = await agentHandler.handler(event);
  //   expect(response.statusCode).toBe(500);
  //   expect(JSON.parse(response.body).error).toBe('Failed to store item in DynamoDB.');
  // });

  // test('Health Check: Return 200 ok status layout', async () => {
  //   const response = await agentHandler.health({});
  //   expect(response.statusCode).toBe(200);
  //   expect(JSON.parse(response.body).status).toBe('ok');
  // });
});

// ============================================================================
// 3. DATABASE INTEGRATION TESTS (src/db/dynamodb.js)
// ============================================================================
describe('Database Layer Unit Tests (dynamodb.js)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('getNextId: Should successfully increment and return the new sequence as a string', async () => {
    mockSendFn.mockResolvedValueOnce({
      Attributes: { seq: 105 }
    });

    const result = await actualDb.getNextId('MyTestTable');
    expect(result).toBe('105');
    expect(mockSendFn).toHaveBeenCalledTimes(1);
  });

  test('getNextId: Should throw an error if the returned sequence value is missing', async () => {
    mockSendFn.mockResolvedValueOnce({
      Attributes: undefined
    });

    await expect(actualDb.getNextId('MyTestTable')).rejects.toThrow('Failed to generate incremental id');
  });

  test('putItem: Should pass the correct payload parameters down to the DynamoDB PutCommand', async () => {
    mockSendFn.mockResolvedValueOnce({ $metadata: { statusCode: 200 } });

    const dummyItem = { uuid: '105', agentName: 'TestAgent' };
    await actualDb.putItem('MyTestTable', dummyItem);

    expect(mockSendFn).toHaveBeenCalledTimes(1);
  });
});