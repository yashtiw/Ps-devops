const createController = require("./controllers/createController");
const getController = require("./controllers/getController");
const updateController = require("./controllers/updateController");
const executeController = require("./controllers/executeController");
const createAndAssociateController = require('./controllers/createAndAssociateController');

exports.handler = async (event) => {
  console.log("Event", event);
  event.body = typeof event.body === "object" ? event.body : JSON.parse(event.body);
  event.body = event.body || {};
  event.queryStringParameters = event.queryStringParameters === null ? {} : event.queryStringParameters;
  console.log("Event", event);
  const deploymentBasePath = '/functions';
  const version = "v9";
  const basePath = deploymentBasePath + "/servicenow/" + version;
  const finalResource = `${event.httpMethod} ${event.path.split('/')[event.path.split('/').length - 1]}`;
  console.log('finalResource', finalResource);
  let response;
  switch (finalResource) {
    case `GET get`:
    case `POST get`:
      response = await getController.get(event);
      break;
    case `POST update`:
      response = await updateController.update(event);
      break;
    case `POST create`:
      response = await createController.create(event);
      break;
    case `POST execute-scripted-api`:
      response = await executeController.executeScriptedAPI(event);
      break;
    case `POST create-associate`:
      response = await createAndAssociateController.createAndAssociate(event);
      break;
    default:
      response = {
        statusCode: 400,
        body: JSON.stringify({ message: "Invalid request path/method" }),
      };
  }

  response.headers = {
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "OPTIONS,POST,GET",
  };
  if (event.queryStringParameters?.encapsulateResponseIn || event.body?.encapsulateResponseIn) {
    const encapsulatedIn = event.queryStringParameters?.encapsulateResponseIn || event.body?.encapsulateResponseIn;
    const encapsulatedResponse = {};
    encapsulatedResponse[encapsulatedIn] = JSON.parse(response.body);
    response.body = JSON.stringify(encapsulatedResponse);
    console.log("Returning encapsulatedResponse from Lambda: ", response.body);
  }
  console.log("Returning Response from Lambda: ", response);
  return response;
};
