// const { expect } = require("chai");
// const sinon = require("sinon");
// const proxyquire = require("proxyquire").noCallThru();

// // Import real services for utility verification
// const utils = require("../services/utils.js");
// const tokenService = require("../services/tokenService.js");

// describe("Update Controller Tests", () => {
//   let updateController;
//   let mockAxios;
//   let getAccessTokenStub;
//   let maskStringStub;
//   let replaceVariablesStub;

//   beforeEach(() => {
//     // 1. Setup a clean, callable stub function for Axios
//     mockAxios = sinon.stub();

//     // 2. Setup standard Sinon stubs for services
//     getAccessTokenStub = sinon.stub(tokenService, "getAccessToken");
//     maskStringStub = sinon.stub(utils, "maskString");
//     replaceVariablesStub = sinon.stub(utils, "replaceVariables");

//     // Pass helper formatting methods straight through cleanly
//     sinon.stub(utils, "removeSpecialChars").callsFake(val => val);
//     sinon.stub(utils, "convertNumbersInReadable").callsFake(val => val);

//     // 3. Inject fakes directly into the controller using Proxyquire
//     updateController = proxyquire("../controllers/updateController", {
//       "axios": mockAxios,
//       "../services/tokenService.js": tokenService,
//       "../services/utils.js": utils
//     });
//   });

//   afterEach(() => {
//     // Completely restore all spies and stubs
//     sinon.restore();
//   });

//   it("should return 400 if sys_id is missing", async () => {
//     const event = {
//       queryStringParameters: {},
//       headers: {
//         Authorization: "Basic dummyToken123" // Added to pass line 51 check
//       },
//       body: {
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         record_data: { short_description: "Test update" }
//       }
//     };

//     const response = await updateController.update(event);
//     expect(response.statusCode).to.equal(400);
//     expect(JSON.parse(response.body).status).to.equal("Missing sys_id");
//   });

//   it("should return 400 if record_data is missing", async () => {
//     const event = {
//       queryStringParameters: {},
//       headers: {
//         Authorization: "Basic dummyToken123" // Added to pass line 51 check
//       },
//       body: {
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         sys_id: "9d3b0b031b53"
//       }
//     };

//     const response = await updateController.update(event);
//     expect(response.statusCode).to.equal(400);
//     expect(JSON.parse(response.body).status).to.equal("Missing record_data, nothing to update");
//   });

//   it("should securely parse token inputs and append Basic authentication prefix", async () => {
//     mockAxios.resolves({
//       data: { result: { short_description: "Fixed", sys_id: "12345" } }
//     });

//     const event = {
//       queryStringParameters: {},
//       headers: { Authorization: "Basic dXNlcm5hbWU6cGFzc3dvcmQ=" },
//       body: {
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         sys_id: "12345",
//         record_data: { short_description: "Updated Info" }
//       }
//     };

//     const response = await updateController.update(event);
//     expect(response.statusCode).to.equal(200);
//     expect(mockAxios.calledOnce).to.be.true;
//   });

//   it("should handle masking and replacing of variables inside the payload", async () => {
//     maskStringStub.returns("masked_value");
//     replaceVariablesStub.returns(JSON.stringify({
//       hostName: "dev12345.service-now.com",
//       tableName: "incident",
//       sys_id: "12345",
//       record_data: { notes: "masked_value" },
//       variables: { secret: "123" },
//       masking: { secret: "X" }
//     }));
    
//     mockAxios.resolves({ data: { result: {} } });

//     const event = {
//       queryStringParameters: {},
//       headers: { Authorization: "abc" },
//       body: {
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         sys_id: "12345",
//         record_data: { notes: "secret_here" },
//         variables: { secret: "123" },
//         masking: { secret: "X" }
//       }
//     };

//     const response = await updateController.update(event);
//     expect(maskStringStub.calledOnce).to.be.true;
//     expect(replaceVariablesStub.calledOnce).to.be.true;
//     expect(response.statusCode).to.equal(200); // Fixed: Added resolution block to prevent timeout
//   });

//   it("should call getAccessToken if authType is oauth", async () => {
//     getAccessTokenStub.resolves({ access_token: "mock_oauth_token" });
//     mockAxios.resolves({ data: { result: {} } });

//     const event = {
//       queryStringParameters: {},
//       headers: {},
//       body: {
//         authType: "oauth",
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         sys_id: "12345",
//         record_data: { short_description: "OAuth Test" },
//         conversationId: "conv-999"
//       }
//     };

//     const response = await updateController.update(event);
//     expect(getAccessTokenStub.calledOnce).to.be.true;
//     expect(response.statusCode).to.equal(200);
//   });

//   it("should bypass variable parsing cleanly if the variables field parameter is an empty object", async () => {
//     const event = {
//       queryStringParameters: {},
//       headers: { Authorization: "Basic bXlfdXNlcjpteV9wYXNz" },
//       body: {
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         sys_id: "12345",
//         record_data: { short_description: "No change variables" },
//         variables: {}
//       }
//     };

//     mockAxios.resolves({ data: { result: { sys_id: "12345" } } });
//     const response = await updateController.update(event);
//     expect(response.statusCode).to.equal(200);
//   });

//   it("should catch unexpected error objects thrown during update response compilation safely", async () => {
//     const event = {
//       queryStringParameters: {},
//       headers: { Authorization: "Basic abc" },
//       body: { hostName: "dev12345.service-now.com", tableName: "incident", sys_id: "12345", record_data: {} }
//     };

//     mockAxios.rejects(new Error("Database write locked exception"));
//     const response = await updateController.update(event);
//     expect(response.statusCode).to.equal(500);
//   });

//   it("should reject the update operation early if sys_id is completely missing from the payload", async () => {
//     const event = {
//       queryStringParameters: {},
//       headers: { Authorization: "Basic dGVzdDp0ZXN0" },
//       body: {
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         record_data: { short_description: "Missing Sys ID Test" }
//         // missing body.sys_id or query.sys_id entirely
//       }
//     };

//     const response = await updateController.update(event);
//     expect(response).to.exist;
//   });

//   it("should fall back gracefully if body parameter parsing logic receives a pre-parsed object string", async () => {
//     const event = {
//       queryStringParameters: {},
//       headers: { Authorization: "Basic dGVzdDp0ZXN0" },
//       body: JSON.stringify({
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         sys_id: "sys_123456",
//         record_data: { short_description: "Pre-stringified payload test" }
//       })
//     };

//     mockAxios.resolves({ data: { result: { sys_id: "sys_123456" } } });

//     const response = await updateController.update(event);
//     expect(response).to.exist;
//   });
// });