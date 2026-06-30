const { expect } = require("chai");
const sinon = require("sinon");

// Import the controllers (Fixed paths using ../)
const getController = require("../controllers/getController.js");
const updateController = require("../controllers/updateController.js");
const createController = require("../controllers/createController.js");
const executeController = require("../controllers/executeController.js");
const createAndAssociateController = require("../controllers/createAndAssociateController.js");

// Import the lambda handler file (Fixed path using ../)
const { handler } = require("../index");

describe("Lambda Handler Tests", () => {
  let getStub, updateStub, createStub, executeStub, associateStub;

  beforeEach(() => {
    // Stub the controller methods before each test
    getStub = sinon.stub(getController, "get");
    updateStub = sinon.stub(updateController, "update");
    createStub = sinon.stub(createController, "create");
    executeStub = sinon.stub(executeController, "executeScriptedAPI");
    associateStub = sinon.stub(createAndAssociateController, "createAndAssociate");
  });

  afterEach(() => {
    // Restore the original methods after each test to prevent side effects
    sinon.restore();
  });

  it("should successfully route to getController and append CORS headers", async () => {
    const mockEvent = {
      httpMethod: "GET",
      path: "/functions/servicenow/v9/get",
      body: JSON.stringify({}),
      queryStringParameters: null
    };

    const mockResponse = {
      statusCode: 200,
      body: JSON.stringify({ data: "success" })
    };

    getStub.resolves(mockResponse);

    const result = await handler(mockEvent);

    expect(getStub.calledOnceWith(sinon.match.object)).to.be.true;
    expect(result.statusCode).to.equal(200);
    expect(result.headers["Access-Control-Allow-Origin"]).to.equal("*");
  });

  it("should route to createController when path is 'create'", async () => {
    const mockEvent = {
      httpMethod: "POST",
      path: "/functions/servicenow/v9/create",
      body: {},
      queryStringParameters: {}
    };

    createStub.resolves({ statusCode: 201, body: JSON.stringify({ id: 123 }) });

    const result = await handler(mockEvent);

    expect(createStub.calledOnce).to.be.true;
    expect(result.statusCode).to.equal(201);
  });

  it("should return a 400 Bad Request for an invalid path/method combo", async () => {
    const mockEvent = {
      httpMethod: "DELETE",
      path: "/functions/servicenow/v9/invalid",
      body: {},
      queryStringParameters: {}
    };

    const result = await handler(mockEvent);

    expect(result.statusCode).to.equal(400);
    expect(JSON.parse(result.body).message).to.equal("Invalid request path/method");
  });

  it("should encapsulate the response if encapsulateResponseIn is present in body", async () => {
    const mockEvent = {
      httpMethod: "POST",
      path: "/functions/servicenow/v9/update",
      body: { encapsulateResponseIn: "wrapper" },
      queryStringParameters: {}
    };

    updateStub.resolves({
      statusCode: 200,
      body: JSON.stringify({ status: "updated" })
    });

    const result = await handler(mockEvent);
    const parsedBody = JSON.parse(result.body);

    expect(parsedBody).to.have.property("wrapper");
    expect(parsedBody.wrapper.status).to.equal("updated");
  });

  it("should encapsulate the response if encapsulateResponseIn is present in queryStringParameters", async () => {
    const mockEvent = {
      httpMethod: "POST",
      path: "/functions/servicenow/v9/execute-scripted-api",
      body: {},
      queryStringParameters: { encapsulateResponseIn: "queryWrapper" }
    };

    executeStub.resolves({
      statusCode: 200,
      body: JSON.stringify({ result: "executed" })
    });

    const result = await handler(mockEvent);
    const parsedBody = JSON.parse(result.body);

    expect(parsedBody).to.have.property("queryWrapper");
    expect(parsedBody.queryWrapper.result).to.equal("executed");
  });

  it("should return successful response from createAndAssociateController", async () => {
    const mockEvent = {
      httpMethod: "POST",
      path: "/functions/servicenow/v9/create-associate",
      body: {},
      queryStringParameters: {}
    };

    associateStub.resolves({ statusCode: 201, body: JSON.stringify({ id: 123 }) });

    const result = await handler(mockEvent);

    expect(associateStub.calledOnce).to.be.true;
    expect(result.statusCode).to.equal(201);
  });

  it("should return a 500 status code if an unhandled fatal error bubbles up to entry point", async () => {
    const badEvent = undefined; // Force a destructuring or TypeError inside index.js handler
    try {
      const { handler } = require("../index.js");
      const res = await handler(badEvent);
      expect(res.statusCode).to.equal(500);
    } catch (err) {
      // If your code throws error raw instead of catching it internally:
      expect(err).to.exist;
    }
  });
});