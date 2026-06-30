// const { expect } = require("chai");
// const sinon = require("sinon");
// const proxyquire = require("proxyquire").noCallThru();

// const utils = require("../services/utils.js");
// const tokenService = require("../services/tokenService.js");

// describe("Create Controller Tests", () => {
//   let createController;
//   let mockAxios;
//   let getAccessTokenStub;
//   let maskStringStub;
//   let replaceVariablesStub;

//   beforeEach(() => {
//     mockAxios = sinon.stub();
//     getAccessTokenStub = sinon.stub(tokenService, "getAccessToken");
//     maskStringStub = sinon.stub(utils, "maskString");
//     replaceVariablesStub = sinon.stub(utils, "replaceVariables");

//     sinon.stub(utils, "removeSpecialChars").callsFake(val => val);
//     sinon.stub(utils, "convertNumbersInReadable").callsFake(val => val);

//     createController = proxyquire("../controllers/createController", {
//       "axios": mockAxios,
//       "../services/tokenService.js": tokenService,
//       "../services/utils.js": utils
//     });
//   });

//   afterEach(() => {
//     sinon.restore();
//   });

//   it("should return 400 if record_data is missing", async () => {
//     const event = {
//       queryStringParameters: {},
//       headers: { Authorization: "Basic dGVzdDp0ZXN0" },
//       body: {
//         hostName: "dev12345.service-now.com",
//         tableName: "incident"
//       }
//     };

//     const response = await createController.create(event);
//     expect(response.statusCode).to.equal(400);
//     expect(JSON.parse(response.body).status).to.equal("Missing record_data, nothing to create");
//   });

//   it("should return 500 if an invalid token is provided for Basic Auth", async () => {
//     const event = {
//       queryStringParameters: {},
//       headers: {},
//       body: {
//         authType: "basic",
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         record_data: { short_description: "Crash me" }
//       }
//     };

//     const response = await createController.create(event);
//     expect(response.statusCode).to.equal(500);
//   });

//   it("should successfully create a record via Basic Auth and attach implicit parameters", async () => {
//     const event = {
//       queryStringParameters: {},
//       headers: { authorization: "your-basic-token" },
//       body: {
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         record_data: { short_description: "New Incident Creation" }
//       }
//     };

//     mockAxios.resolves({
//       data: { result: { sys_id: "sys_112233", number: "INC0010001" } }
//     });

//     const response = await createController.create(event);
//     expect(response.statusCode).to.equal(200);
//     expect(mockAxios.calledOnce).to.be.true;
//   });

//   it("should parse variables, apply masking, and dispatch an OAuth bearer context", async () => {
//     maskStringStub.returns("masked_password");
//     replaceVariablesStub.returns(JSON.stringify({
//       hostName: "dev12345.service-now.com",
//       tableName: "incident",
//       authType: "oauth",
//       record_data: { description: "User password is masked_password" },
//       variables: { secret: "1234" },
//       masking: { secret: "X" }
//     }));

//     getAccessTokenStub.resolves({ access_token: "oauth_access_token_xyz" });
//     mockAxios.resolves({ data: { result: { sys_id: "sys_abc" } } });

//     const event = {
//       queryStringParameters: {},
//       headers: {}, // Keep headers empty so authType explicitly falls to OAuth block evaluation
//       body: {
//         authType: "oauth",
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         record_data: { description: "User password is {{secret}}" },
//         variables: { secret: "1234" },
//         masking: { secret: "X" }
//       }
//     };

//     const response = await createController.create(event);
//     expect(response.statusCode).to.equal(200);
//     expect(getAccessTokenStub.calledOnce).to.be.true;
//   });

//   it("should trigger token regeneration and retry the request if a 401 error is thrown during OAuth", async () => {
//     const event = {
//       queryStringParameters: {},
//       headers: {},
//       body: {
//         authType: "oauth",
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         record_data: { short_description: "Retry logic test" }
//       }
//     };

//     getAccessTokenStub.onFirstCall().resolves({ access_token: "expired_token" });
//     getAccessTokenStub.onSecondCall().resolves({ access_token: "refreshed_token" });

//     const error401 = new Error("Unauthorized");
//     error401.response = { status: 401 };

//     mockAxios.onFirstCall().rejects(error401);
//     mockAxios.onSecondCall().resolves({ data: { result: { sys_id: "sys_retry_success" } } });

//     const response = await createController.create(event);
//     expect(response.statusCode).to.equal(200);
//     expect(mockAxios.calledTwice).to.be.true;
//   });

//   it("should capture and parse dates alongside formatting flat dot notation fields", async () => {
//     const event = {
//       queryStringParameters: {},
//       headers: { Authorization: "Basic token" },
//       body: {
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         record_data: { short_description: "Sanitization test" }
//       }
//     };

//     mockAxios.resolves({
//       data: {
//         result: {
//           sys_created_on: "2026-06-15 14:00:00",
//           "caller_id.email": "user@company.com"
//         }
//       }
//     });

//     const response = await createController.create(event);
//     const body = JSON.parse(response.body);
//     expect(body.sys_created_on_date).to.equal("2026-06-15");
//     expect(body.caller_id__email).to.equal("user@company.com");
//   });

//   it("should handle scenario where the response payload result object contains no attributes", async () => {
//     const event = {
//       queryStringParameters: {},
//       headers: { Authorization: "Basic token" },
//       body: {
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         record_data: { short_description: "Empty Result Test" }
//       }
//     };

//     mockAxios.resolves({ data: { result: null } });

//     const response = await createController.create(event);
//     expect(response.statusCode).to.equal(200); 
//   });

//   it("should fallback cleanly if date strings are malformed or missing entirely", async () => {
//     const event = {
//       queryStringParameters: {},
//       headers: { Authorization: "Basic token" },
//       body: { hostName: "dev12345.service-now.com", tableName: "incident", record_data: {} }
//     };

//     mockAxios.resolves({ data: { result: { sys_created_on: "not-a-valid-date" } } });

//     const response = await createController.create(event);
//     expect(response.statusCode).to.equal(200);
//   });

//   it("should bypass token extraction gracefully if an unhandled authorization format is provided", async () => {
//     const event = {
//       queryStringParameters: {},
//       headers: { Authorization: "Bearer odd-token-format-without-oauth-type" },
//       body: {
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         record_data: { short_description: "Testing token format fallbacks" }
//       }
//     };

//     const response = await createController.create(event);
//     expect(response).to.exist;
//   });
// });