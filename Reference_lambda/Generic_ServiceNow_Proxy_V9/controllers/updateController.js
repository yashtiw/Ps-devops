const axios = require("axios");
const {
  removeSpecialChars,
  replaceVariables,
  maskString,
  convertNumbersInReadable,
} = require("../services/utils.js");
const { getAccessToken } = require("../services/tokenService.js");

module.exports = {
  update: async (event) => {
    try {
      const requestVariables =
        event.queryStringParameters.variables || event.body.variables || {};
      const requestVariableMasking =
        event.queryStringParameters.masking || event.body.masking || {};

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

      const hostName = event.body.hostName;
      const tableName = event.body.tableName;
      const sys_id = event.body.sys_id;
      const record_data = event.body.record_data;

      const sysparm_fields = event.body.sysparm_fields;
      const sysparm_display_value = event.body.sysparm_display_value || false;
      const sysparm_input_display_value = event.body.sysparm_input_display_value || false;
      const identifier = event.body.bfid || event.body.conversationId;
      let readableFields = event.body.readableFields;
      readableFields = readableFields ? readableFields.split(",") : [];

      let auth;
      const authType = event.body.authType?.toLowerCase() || '';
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

      if (!sys_id) {
        return {
          statusCode: 400,
          body: JSON.stringify({ status: "Missing sys_id" }),
        };
      }

      if (!record_data) {
        return {
          statusCode: 400,
          body: JSON.stringify({
            status: "Missing record_data, nothing to update",
          }),
        };
      }

      const options = {
        method: "put",
        baseURL: `https://${hostName}`,
        url: `/api/now/table/${tableName}/${sys_id}`,
        params: {
          sysparm_display_value,
          sysparm_fields,
        },
        data: record_data,
        headers: { Authorization: `${auth}` },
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
        } else
          return {
            statusCode: e.response.status,
            body: JSON.stringify(e.response.data),
          };
      }

      if (
        snowResponse &&
        snowResponse.data &&
        snowResponse.data.result &&
        snowResponse.data.result
      ) {
        console.log("Found a record, sanitizing", snowResponse.data.result);
        const record = snowResponse.data.result;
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
            record[key + "_readable"] = convertNumbersInReadable(
              removeSpecialChars(value)
            );
          }
        }

        for (const [key, value] of Object.entries(record)) {
          if (key.indexOf("." > -1)) {
            record[key.replace(/\./g, "__")] = value;
          }
        }
        apiResponse = record;
        apiResponse["__total_records_matched"] = 1;
        apiResponse["__no_records_matched"] = "false";

        apiResponse["g__total_records_matched"] = 1;
        apiResponse["g__no_records_matched"] = "false";
      }

      if (apiResponse && Object.keys(apiResponse).length === 0) {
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
      return {
        statusCode: 500,
        body: JSON.stringify(e),
      };
    }
  },
};
