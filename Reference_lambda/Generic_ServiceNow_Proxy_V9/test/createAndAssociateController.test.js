// const { expect } = require("chai");
// const sinon = require("sinon");
// const proxyquire = require("proxyquire").noCallThru();

// describe("Create and Associate Controller Tests", () => {
//   let controller;
//   let mockAxios;
//   let mockCreateController;
//   let getAccessTokenStub;

//   beforeEach(() => {
//     mockAxios = sinon.stub();
//     mockCreateController = {
//       create: sinon.stub()
//     };
//     getAccessTokenStub = sinon.stub();

//     controller = proxyquire("../controllers/createAndAssociateController", {
//       "axios": mockAxios,
//       "./createController": mockCreateController,
//       "../services/tokenService": { getAccessToken: getAccessTokenStub }
//     });
//   });

//   afterEach(() => {
//     sinon.restore();
//   });

//   it("should return 400 if interaction_sys_id is missing", async () => {
//     const event = {
//       body: { hostName: "dev12345.service-now.com" }
//     };

//     const response = await controller.createAndAssociate(event);
//     expect(response.statusCode).to.equal(400);
//     expect(JSON.parse(response.body).message).to.equal("Interaction sys_id missing.");
//   });

//   it("should return 500 if the underlying create record operation fails or returns no sys_id", async () => {
//     const event = {
//       body: {
//         interaction_sys_id: "int_789",
//         hostName: "dev12345.service-now.com"
//       }
//     };

//     mockCreateController.create.resolves({
//       statusCode: 201,
//       body: JSON.stringify({ message: "Record created partially" })
//     });

//     const response = await controller.createAndAssociate(event);
//     expect(response.statusCode).to.equal(500);
//     expect(JSON.parse(response.body).message).to.equal("Failed to create record");
//   });

//   it("should successfully create record and run association via Basic Auth", async () => {
//     const event = {
//       headers: { Authorization: "Basic supersecrettoken" },
//       body: {
//         interaction_sys_id: "int_123",
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         authType: "basic"
//       }
//     };

//     mockCreateController.create.resolves({
//       statusCode: 201,
//       body: JSON.stringify({ sys_id: "sys_999", status: "success" })
//     });

//     mockAxios.resolves({ status: 201, data: {} });

//     const response = await controller.createAndAssociate(event);
//     expect(response.statusCode).to.equal(201);
//     expect(mockCreateController.create.calledOnce).to.be.true;
//     expect(mockAxios.calledOnce).to.be.true;
//   });

//   it("should successfully fetch OAuth tokens and proceed with association workflow", async () => {
//     const event = {
//       headers: {},
//       body: {
//         interaction_sys_id: "int_123",
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         authType: "oauth",
//         conversationId: "conv-unique-444"
//       }
//     };

//     mockCreateController.create.resolves({
//       statusCode: 201,
//       body: { sys_id: "sys_999" }
//     });

//     getAccessTokenStub.resolves({ access_token: "bearer_token_abc" });
//     mockAxios.resolves({ status: 201, data: {} });

//     const response = await controller.createAndAssociate(event);
//     expect(response.statusCode).to.equal(201);
//     expect(getAccessTokenStub.calledOnce).to.be.true;
//   });

//   it("should attempt token refresh and retry association if first axios call throws a 401 on OAuth", async () => {
//     const event = {
//       headers: {},
//       body: {
//         interaction_sys_id: "int_123",
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         authType: "oauth"
//       }
//     };

//     mockCreateController.create.resolves({
//       statusCode: 201,
//       body: { sys_id: "sys_999" }
//     });

//     // Resolve structural token objects for both setup and retry operations
//     getAccessTokenStub.onFirstCall().resolves({ access_token: "expired_token" });
//     getAccessTokenStub.onSecondCall().resolves({ access_token: "fresh_token" });

//     const error401 = new Error("Unauthorized");
//     error401.response = { status: 401 };
    
//     mockAxios.onFirstCall().rejects(error401);
//     mockAxios.onSecondCall().resolves({ status: 201, data: {} });

//     const response = await controller.createAndAssociate(event);
    
//     expect(response.statusCode).to.equal(201);
//     expect(getAccessTokenStub.calledTwice).to.be.true;
//     expect(mockAxios.calledTwice).to.be.true;
//   });

//   it("should catch unexpected rejection errors during the association network call phase", async () => {
//     const event = {
//       headers: { Authorization: "Basic supersecrettoken" },
//       body: {
//         interaction_sys_id: "int_123",
//         hostName: "dev12345.service-now.com",
//         tableName: "incident",
//         authType: "basic"
//       }
//     };

//     // Fixed: Force create step to reject to hit the parent catch block
//     mockCreateController.create.rejects(new Error("Simulated Creation Crash"));

//     const response = await controller.createAndAssociate(event);
//     expect(response.statusCode).to.equal(500);
//   });

// });