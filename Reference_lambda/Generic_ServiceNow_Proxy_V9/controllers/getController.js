const axios = require("axios");
const htmlToText = require('html-to-text').convert;
const { NodeHtmlMarkdown } = require('node-html-markdown');
const htmlToMarkdown = (html) => NodeHtmlMarkdown.translate(html);
const {
  removeSpecialChars,
  formatPhoneNumber,
  maskString,
  waitFor,
  replaceVariables,
  convertNumbersInReadable,
  isHTML
} = require("../services/utils.js");
const {
  matchUsingAI
} = require("../services/ai.service.js");
const { getAccessToken } = require("../services/tokenService.js");

module.exports = {
  get: async (event) => {
    try {
      const requestVariables =
        event.queryStringParameters.variables || event.body.variables || {};
      const requestVariableMasking =
        event.queryStringParameters.masking || event.body.masking || {};

      // Decode sysparm_query before replacing variables.
      event.queryStringParameters.sysparm_query =
        event.queryStringParameters.sysparm_query &&
        decodeURIComponent(event.queryStringParameters.sysparm_query);
      event.body.sysparm_query =
        event.body.sysparm_query &&
        decodeURIComponent(event.body.sysparm_query);

      if (requestVariables && Object.keys(requestVariables).length > 0) {
        console.log("Variables", event.body.variables);
        console.log("Found request variable masking, masking before replacing");
        if (
          requestVariableMasking &&
          Object.keys(requestVariableMasking).length > 0
        ) {
          for (const key of Object.keys(requestVariableMasking)) {
            const mask = requestVariableMasking[key];
            const masked = maskString(requestVariables[key], mask);
            requestVariables[key] = masked;
          }
        }
        console.log(
          "Request variables after masking",
          JSON.stringify(requestVariables)
        );
        event.body = JSON.parse(
          replaceVariables(JSON.stringify(event.body), event.body.variables)
        );
      }

      if (requestVariables) {
        console.log("Variables", requestVariables);
        event.body = JSON.parse(
          replaceVariables(JSON.stringify(event.body), requestVariables)
        );
      }
      const identifier =
        event.queryStringParameters.bfid || event.body.bfid || event.queryStringParameters.conversationId || event.body.conversationId || '';
      let auth;
      const hostName =
        event.queryStringParameters.hostName || event.body.hostName;
      const authType = event.queryStringParameters.authType?.toLowerCase() || event.body.authType?.toLowerCase() || '';
      if (!authType || authType === 'basic') {
        const tokenInput = event.headers['Authorization'] || event.headers['authorization'] || event.body.auth || event.queryStringParameters.auth;
        if (!tokenInput) {
          throw new Error('Invalid token');
        }
        auth = tokenInput?.trim().toLowerCase().startsWith('basic ') ? tokenInput : `Basic ${tokenInput}`;
      } else if (authType === 'oauth') {
        try {
          let tokenResp = await getAccessToken({ hostName, operation: 'get-token', identifier });
          auth = `Bearer ${tokenResp.access_token}`;
        } catch (e) {
          throw new Error(`Failed to retrieve access token ${e?.message || e}`);
        }
      }

      let phoneFields =
        event.queryStringParameters.phoneFields || event.body.phoneFields;
      phoneFields = phoneFields ? phoneFields.split(",") : [];

      let phoneNumber =
        event.queryStringParameters.phoneNumber || event.body.phoneNumber;
      const phoneFormats = phoneNumber ? formatPhoneNumber(phoneNumber) : {};

      let readableFields =
        event.queryStringParameters.readableFields || event.body.readableFields;
      readableFields = readableFields ? readableFields.split(",") : [];

      let convertFields = event.queryStringParameters.convertFields || event.body.convertFields;

      if (typeof convertFields === "string") {
        try {
          convertFields = JSON.parse(convertFields);
        } catch (e) {
          console.log("Invalid convertFields JSON. Expected an array.", e);
          convertFields = [];
        }
      }
      if (!Array.isArray(convertFields)) convertFields = [];

      const tableName =
        event.queryStringParameters.tableName || event.body.tableName;
      let sysparm_query = decodeURIComponent(
        event.queryStringParameters.sysparm_query || event.body.sysparm_query
      );
      const sysparm_limit =
        event.queryStringParameters.sysparm_limit ||
        event.body.sysparm_limit ||
        1;
      const sysparm_fields =
        event.queryStringParameters.sysparm_fields || event.body.sysparm_fields;

      const sysparm_display_value =
        event.queryStringParameters.sysparm_display_value ||
        event.body.sysparm_display_value ||
        false;

      const mergeResponseArrayIntoObject =
        event.queryStringParameters.mergeResponseArrayIntoObject ||
        event.body.mergeResponseArrayIntoObject ||
        false;

      const requestTimeout =
        event.queryStringParameters.requestTimeout ||
        event.body.requestTimeout ||
        undefined;

      const filterUsingAI = event.queryStringParameters.filterUsingAI ||
        event.body.filterUsingAI ||
        false;

      const filterAILimit = event.queryStringParameters.filterUsingAI ||
        event.body.filterAILimit ||
        1;

      const filterPhraseForAI = event.queryStringParameters.filterPhraseForAI ||
        event.body.filterPhraseForAI ||
        false;

      const filterForAIPrimaryKey = event.queryStringParameters.filterForAIPrimaryKey ||
        event.body.filterForAIPrimaryKey ||
        false;

      const additionalUserPrompt = event.queryStringParameters.additionalUserPrompt ||
        event.body.additionalUserPrompt || '';

      let filterFieldsForAI = event.queryStringParameters?.filterFieldsForAI || event.body?.filterFieldsForAI || "";
      filterFieldsForAI = Array.isArray(filterFieldsForAI) ? filterFieldsForAI : filterFieldsForAI.split(',').map(field => field.trim()).filter(Boolean);

      let apiResponse = {};

      if (phoneFields.length > 0 && phoneNumber) {
        let phoneQuery = "";
        let phoneQueries = [];
        for (const phoneField of phoneFields) {
          phoneQueries.push(
            `${phoneField}LIKE${phoneFormats.raw}^OR${phoneField}LIKE${phoneFormats.format1}^OR${phoneField}LIKE${phoneFormats.format2}^OR${phoneField}LIKE${phoneFormats.format3}`
          );
        }
        phoneQuery = phoneQueries.join("^OR");
        if (phoneQuery) {
          sysparm_query =
            phoneQuery + (sysparm_query ? "^" + sysparm_query : "");
        }
      }

      const options = {
        method: "get",
        baseURL: `https://${hostName}`,
        url: `/api/now/table/${tableName}`,
        params: {
          sysparm_query,
          sysparm_display_value,
          sysparm_fields,
          sysparm_limit: sysparm_limit,
        },
        headers: { Authorization: auth },
      };
      console.log("Fetching Data", options);
      let snowResponse;
      try {
        if (requestTimeout) {
          const getData = async function (options) {
            return new Promise(async (resolve, reject) => {
              try {
                let response = await axios(options);
                console.log("Resolving from actual function");
                resolve(response);
              } catch (e) {
                console.log("Error occurred in API", e);
                if (e?.response?.status == 401 && authType && authType === 'oauth') {
                  try {
                    const tokenResp2 = await getAccessToken({ hostName, operation: 'generate-token', identifier });
                    options['headers']['Authorization'] = `Bearer ${tokenResp2.access_token}`;
                    response = await axios(options);
                    console.log("snowResponse", response);
                    resolve(response);
                  } catch (ex) {
                    resolve({
                      statusCode: ex.response?.status || ex.status,
                      body: JSON.stringify(ex.response?.data || ex.data),
                    });
                  }
                }
                else {
                  resolve({
                    statusCode: e.response?.status || e.status,
                    body: JSON.stringify(e.response?.data || e.data),
                  });
                }
              }
            });
          };
          let response = await waitFor(getData, options, requestTimeout);
          console.log("Return response from lambda", response);
          if (response && response.data && response.data.result) {
            snowResponse = response;
          } else {
            if (typeof response.data === "string") {
              response = {
                status: "Unknown error at ServiceNow",
                statusCode: 500,
                success: false,
              };
            }
            return {
              statusCode: 200,
              body: JSON.stringify(response),
            };
          }
        } else {
          console.log("Request timeout not configured");
          try {
            snowResponse = await axios(options);
            console.log("snowResponse1", snowResponse);
          } catch (e) {
            if (e?.response?.status == 401 && authType && authType === 'oauth') {
              try {
                const tokenResp3 = await getAccessToken({ hostName, operation: 'generate-token', identifier });
                options['headers']['Authorization'] = `Bearer ${tokenResp3.access_token}`;
                snowResponse = await axios(options);
                console.log("snowResponse3", snowResponse);
              } catch (ex) {
                throw ex;
              }
            } else throw e;
          }

        }
      } catch (e) {
        console.log("Error occured in API:", e);
        return {
          statusCode: e.response?.status || e.status,
          body: JSON.stringify(e.response?.data || e.data),
        };
      }

      // filter records using AI
      if (
        snowResponse &&
        snowResponse.data &&
        snowResponse.data.result &&
        snowResponse.data.result[0] && filterUsingAI
      ) {
        console.log(`Filtering ${snowResponse.data.result.length} records based using '${filterPhraseForAI}' phrase.`);
        snowResponse.data.result = await matchUsingAI(additionalUserPrompt, filterFieldsForAI, filterPhraseForAI, snowResponse.data.result, filterForAIPrimaryKey, filterAILimit);
      }

      if (
        snowResponse &&
        snowResponse.data &&
        snowResponse.data.result &&
        snowResponse.data.result[0]
      ) {
        const fieldConversionMap = {};
        if (convertFields && convertFields.length > 0) {
          convertFields.forEach((config) => {
            if (config?.field)
              fieldConversionMap[config.field] = { from: config.from?.toLowerCase() || '', to: config.to?.toLowerCase() || '' };
          });
        }
        for (const record of snowResponse.data.result) {
          for (const [key, value] of Object.entries(record)) {
            if (
              typeof value === "string" &&
              value.match(/(\d{4}-[01]\d-[0-3]\d) [0-2]\d:[0-5]\d:[0-5]\d/)
            ) {
              record[key + "_date"] = value.match(
                /(\d{4}-[01]\d-[0-3]\d) [0-2]\d:[0-5]\d:[0-5]\d/
              )[1];
            } else if (
              readableFields &&
              readableFields.indexOf(key) > -1 &&
              typeof value === "string"
            ) {
              let processedValue = value;
              if (isHTML(processedValue)) {
                try {
                  processedValue = htmlToText(processedValue, { wordwrap: false });
                }
                catch (ex) {
                  console.log(`HTML parsing failed for ${key}`, ex);
                }
              }
              record[key + "_readable"] = convertNumbersInReadable(
                removeSpecialChars(processedValue)
              );
            }
            if (convertFields && fieldConversionMap[key]) {
              let processedValue = value;
              if (fieldConversionMap[key].from === 'html' && isHTML(processedValue)) {
                try {
                  if (fieldConversionMap[key].to === 'text') {
                    processedValue = htmlToText(processedValue, { wordwrap: false });
                    processedValue = convertNumbersInReadable(removeSpecialChars(processedValue));
                  } else if (fieldConversionMap[key].to === 'markdown') {
                    processedValue = htmlToMarkdown(processedValue);
                    processedValue = processedValue.replace(/\s+/g, ' ').trim();
                  }
                  record[key + "_converted"] = processedValue;
                }
                catch (ex) {
                  console.log(`HTML parsing failed for ${key}`, ex);
                }
              }

            }
          }

          for (const [key, value] of Object.entries(record)) {
            if (key.indexOf(".") > -1) {
              record[key.replace(/\./g, "__")] = value;
            }
          }
        }
        if (sysparm_limit === 1) {
          apiResponse = snowResponse.data.result[0];
          apiResponse["__no_records_matched"] = "false";
          apiResponse["__total_records_matched"] = 1;

          apiResponse["g__no_records_matched"] = "false";
          apiResponse["g__total_records_matched"] = 1;
        } else {
          apiResponse = snowResponse.data.result;
        }
      }

      if (mergeResponseArrayIntoObject) {
        if (Array.isArray(apiResponse)) {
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
        } else {
          apiResponse["__no_records_matched"] = "true";
          apiResponse["__total_records_matched"] = 0;

          apiResponse["g__no_records_matched"] = "true";
          apiResponse["g__total_records_matched"] = 0;
        }
      }

      if (apiResponse && Object.keys(apiResponse).length === 0) {
        // const fields = sysparm_fields.split(",");
        // fields.forEach(field => apiResponse[field] = '');
        apiResponse["__no_records_matched"] = "true";
        apiResponse["__total_records_matched"] = 0;

        apiResponse["g__no_records_matched"] = "true";
        apiResponse["g__total_records_matched"] = 0;
      }

      return {
        statusCode: 200,
        body: JSON.stringify(apiResponse),
      };
    } catch (e) {
      console.log("Error occured", e);
    }
  },
};
