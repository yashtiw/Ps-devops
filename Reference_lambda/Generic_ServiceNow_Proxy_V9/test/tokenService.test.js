// const { expect } = require("chai");
// const sinon = require("sinon");
// const { LambdaClient, InvokeCommand } = require("@aws-sdk/client-lambda");

// describe("Token Service Tests", () => {
//   let envBackup;
//   let clientSendStub;
//   let tokenService;

//   before(() => {
//     // 1. Back up original environment variables
//     envBackup = { ...process.env };

//     // 2. Set mock environment variables before requiring the service
//     process.env.OAUTH_LAMBDA_NAME = "mock-oauth-lambda";
//     process.env.OAUTH_LAMBDA_REGION = "us-east-1";

//     // Now import the service so it instantiates with our fake environment variables
//     tokenService = require("../services/tokenService");
//   });

//   after(() => {
//     // Restore original environment variables after all tests finish
//     process.env = envBackup;
//   });

//   beforeEach(() => {
//     // Stub the .send() method on LambdaClient's prototype to intercept all AWS calls
//     clientSendStub = sinon.stub(LambdaClient.prototype, "send");
//   });

//   afterEach(() => {
//     // Clean up stubs after every test
//     sinon.restore();
//   });

//   it("should successfully retrieve and parse the access token when Lambda returns a valid stringified body", async () => {
//     // Mock successful payload coming back from AWS Lambda
//     const mockLambdaResponse = {
//       body: JSON.stringify({ access_token: "mock_token_123", expires_in: 3600 })
//     };
    
//     // AWS SDK returns a Uint8Array/Buffer representation of the Payload
//     const mockSdkResult = {
//       Payload: Buffer.from(JSON.stringify(mockLambdaResponse))
//     };

//     clientSendStub.resolves(mockSdkResult);

//     const result = await tokenService.getAccessToken({
//       hostName: "dev12345.service-now.com",
//       operation: "get-token",
//       identifier: "session-id-xyz"
//     });

//     // Verify client.send was called with an InvokeCommand structure
//     expect(clientSendStub.calledOnce).to.be.true;
//     const invokedCommand = clientSendStub.firstCall.args[0];
//     expect(invokedCommand).to.be.an.instanceOf(InvokeCommand);

//     // Verify token payload data parsing
//     expect(result).to.have.property("access_token");
//     expect(result.access_token).to.equal("mock_token_123");
//   });

//   it("should successfully return body if it arrives already parsed as an object", async () => {
//     const mockLambdaResponse = {
//       body: { access_token: "already_an_object_token" }
//     };
    
//     clientSendStub.resolves({
//       Payload: Buffer.from(JSON.stringify(mockLambdaResponse))
//     });

//     const result = await tokenService.getAccessToken({
//       hostName: "dev12345.service-now.com",
//       operation: "get-token"
//     });

//     expect(result.access_token).to.equal("already_an_object_token");
//   });

//   it("should throw a formatted error if response Payload is completely missing", async () => {
//     // Simulate AWS sending an empty envelope response back
//     clientSendStub.resolves({});

//     try {
//       await tokenService.getAccessToken({ hostName: "test.com", operation: "get-token" });
//       throw new Error("Test should have thrown an error but didn't");
//     } catch (err) {
//       expect(err.message).to.equal("OAuth Lambda invocation failed: Invalid Response.");
//       expect(err.status).to.equal(500);
//     }
//   });

//   it("should throw a formatted error if result has no inner body element", async () => {
//     const mockInvalidResponse = { unmappedField: "garbage data" };

//     clientSendStub.resolves({
//       Payload: Buffer.from(JSON.stringify(mockInvalidResponse))
//     });

//     try {
//       await tokenService.getAccessToken({ hostName: "test.com", operation: "get-token" });
//       throw new Error("Test should have thrown an error but didn't");
//     } catch (err) {
//       expect(err.message).to.equal("OAuth Lambda invocation failed: Result empty.");
//     }
//   });

//   it("should catch AWS SDK connection crashes and wrap the message cleanly", async () => {
//     // Force the AWS client to throw an explicit connection/configuration rejection
//     clientSendStub.rejects(new Error("ResourceNotFoundException"));

//     try {
//       await tokenService.getAccessToken({ hostName: "test.com", operation: "get-token" });
//       throw new Error("Test should have thrown an error but didn't");
//     } catch (err) {
//       expect(err.message).to.contain("OAuth Lambda invocation failed: ResourceNotFoundException");
//       expect(err.status).to.equal(500);
//       expect(err.data.error).to.equal("Failed to retrieve access token");
//     }
//   });
// });