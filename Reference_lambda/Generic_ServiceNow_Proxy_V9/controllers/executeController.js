const axios = require("axios");
const { removeSpecialChars, replaceVariables, maskString, convertNumbersInReadable } = require("../services/utils.js");
const { getAccessToken } = require("../services/tokenService.js");
const { matchUsingAI } = require("../services/ai.service.js");
module.exports = {
  executeScriptedAPI: async (event) => {
    try {
      const hostName = event.body.hostName;
      const apiUrl = event.body.apiUrl;
      const queryParams = event.body.queryParams;
      const httpMethod = event.body.httpMethod;
      const headers = event.body.headers;
      const data = event.body.data;
      const mergeResponseArrayIntoObject = event.body.mergeResponseArrayIntoObject;
      const identifier = event.body.bfid || event.body.conversationId;
      const authType = event.body.authType?.toLowerCase() || '';
      const filterUsingAI = event.queryStringParameters.filterUsingAI || event.body.filterUsingAI || false;
      const filterAILimit = event.queryStringParameters.filterUsingAI || event.body.filterAILimit || 1;
      const filterPhraseForAI = event.queryStringParameters.filterPhraseForAI || event.body.filterPhraseForAI || false;
      const filterForAIPrimaryKey = event.queryStringParameters.filterForAIPrimaryKey || event.body.filterForAIPrimaryKey || false;
      const additionalUserPrompt = event.queryStringParameters.additionalUserPrompt ||
        event.body.additionalUserPrompt || '';
      let filterFieldsForAI = event.queryStringParameters?.filterFieldsForAI || event.body?.filterFieldsForAI || "";
      filterFieldsForAI = Array.isArray(filterFieldsForAI) ? filterFieldsForAI : filterFieldsForAI.split(',').map(field => field.trim()).filter(Boolean);

      let auth;
      if (!authType || authType === 'basic') {
        const tokenInput = event.headers['Authorization'] || event.headers['authorization'] || event.body.auth;
        if (!tokenInput) {
          throw new Error('Invalid token');
        }
        auth = tokenInput?.trim().toLowerCase().startsWith('basic ') ? tokenInput : `Basic ${tokenInput}`;
      } else if (authType === 'oauth') {
        try {
          const tokenResp = await getAccessToken({ hostName, operation: 'get-token', identifier });
          auth = `Bearer ${tokenResp.access_token}`;
        } catch (e) {
          throw new Error(`Failed to retrieve access token ${e?.message || e}`);
        }
      }
      let apiResponse = {};

      const options = {
        method: httpMethod,
        baseURL: `https://${hostName}`,
        url: apiUrl,
        params: queryParams,
        data: data,
        headers: { ...headers, Authorization: `${auth}` },
      };

      console.log("Updating Data", options);
      let snowResponse;
      try {
        snowResponse = await axios(options);
        console.log("snowResponse", snowResponse);
      } catch (e) {
        console.log("Error occured in API:", e);
        if (e?.response?.status == 401 && authType && authType === 'oauth') {
          try {
            const tokenResp2 = await getAccessToken({ hostName, operation: 'generate-token', identifier });
            options['headers']['Authorization'] = `Bearer ${tokenResp2.access_token}`;
            snowResponse = await axios(options);
            console.log("snowResponse2", snowResponse);
          } catch (ex) {
            return {
              statusCode: ex?.response?.status || ex?.status || 500,
              body: JSON.stringify(
                ex?.response?.data || ex?.data || { error: ex?.message || "Unknown Error" }
              ),
            };
          }
        } else return {
          statusCode: e.response.status,
          body: JSON.stringify(e.response.data),
        };
      }

      if (snowResponse && snowResponse.data) {
        apiResponse = snowResponse.data;

        // filter records using AI
        if (
          snowResponse &&
          snowResponse.data &&
          Array.isArray(snowResponse.data) &&
          filterUsingAI
        ) {
          console.log(`Filtering ${snowResponse.data.length} records based using '${filterPhraseForAI}' phrase.`);
          snowResponse.data = await matchUsingAI(additionalUserPrompt,filterFieldsForAI, filterPhraseForAI, snowResponse.data, filterForAIPrimaryKey, filterAILimit);
          apiResponse = snowResponse.data;
          apiResponse["__no_records_matched"] = "false";
          apiResponse["__total_records_matched"] = apiResponse.length;
          apiResponse["g__no_records_matched"] = "false";
          apiResponse["g__total_records_matched"] = apiResponse.length;
        }

        if (mergeResponseArrayIntoObject && Array.isArray(snowResponse.data)) {
          const newApiResponse = {};
          for (const [index, record] of apiResponse.entries()) {
            for (const [key, value] of Object.entries(record)) {
              newApiResponse[key + "_" + (parseInt(index, 10) + 1)] = value;
            }
          }
          apiResponse["__no_records_matched"] = "false";
          newApiResponse["__total_records_matched"] = apiResponse.length;
          apiResponse["g__no_records_matched"] = "false";
          newApiResponse["g__total_records_matched"] = apiResponse.length;
          apiResponse = newApiResponse;
        }
      }
      return {
        statusCode: 200,
        body: JSON.stringify(apiResponse),
      };
    } catch (e) {
      console.log("Error occured", e);
      return {
        statusCode: 500,
        body: JSON.stringify(e),
      };
    }
  },
};
