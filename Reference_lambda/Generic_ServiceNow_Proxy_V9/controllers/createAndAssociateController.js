const axios = require("axios");
const createController = require('./createController');
const { getAccessToken } = require("../services/tokenService");

module.exports = {
    createAndAssociate: async (event) => {
        let createResponse;
        let sysId;

        const interactionSysId = event.body.interaction_sys_id;
        if (!interactionSysId) {
            return {
                statusCode: 400,
                body: JSON.stringify({ message: 'Interaction sys_id missing.' })
            };
        }

        try {
            createResponse = await createController.create(event);
            const responseBody = typeof createResponse.body === 'string'
                ? JSON.parse(createResponse.body)
                : createResponse.body;

            sysId = responseBody.sys_id;
            if (!sysId) throw new Error("Created record did not return a sys_id");

        } catch (ex) {
            console.error("Failed to create record:", ex);
            return {
                statusCode: 500,
                body: JSON.stringify({ message: 'Failed to create record', error: ex.message })
            };
        }

        let auth;
        const hostName = event.body.hostName;
        const identifier = event.body.bfid || event.body.conversationId;
        const authType = event.body.authType?.toLowerCase() || '';

        try {
            if (!authType || authType === 'basic') {
                const tokenInput = event.headers['Authorization'] || event.headers['authorization'] || event.body.auth;
                if (!tokenInput) {
                    throw new Error('Invalid basic token provided');
                }
                auth = tokenInput.trim().toLowerCase().startsWith('basic ') ? tokenInput : `Basic ${tokenInput}`;
            } else if (authType === 'oauth') {
                const tokenResp = await getAccessToken({ hostName, operation: 'get-token', identifier });
                auth = `Bearer ${tokenResp.access_token}`;
            }

            const tableName = event.body.tableName;

            await associate({
                hostName,
                authType,
                auth,
                identifier,
                tableName,
                recordSysId: sysId,
                interactionSysId
            });

        } catch (ex) {
            console.error("Error during association phase:", ex);
        }

        return createResponse;
    }
}

async function associate(params) {
    const options = {
        method: "post",
        baseURL: `https://${params.hostName}`,
        url: `/api/now/table/interaction_related_record`,
        data: {
            interaction: params.interactionSysId,
            document_table: params.tableName,
            document_id: params.recordSysId
        },
        headers: { Authorization: params.auth },
    };

    console.log('Association API options:', JSON.stringify(options));

    try {
        await axios(options);
        console.log("Association successful");
    } catch (e) {
        console.warn("Error occurred in association API:", e.message);
        if (e?.response?.status === 401 && params.authType === 'oauth') {
            console.log("Token expired. Regenerating token and retrying...");
            try {
                const tokenResp = await getAccessToken({
                    hostName: params.hostName,
                    operation: 'generate-token',
                    identifier: params.identifier
                });

                options.headers['Authorization'] = `Bearer ${tokenResp.access_token}`;
                await axios(options);
                console.log("Association successful on retry");
            } catch (ex) {
                console.error(`Failed to associate record ${params.recordSysId} of table ${params.tableName} with interaction ${params.interactionSysId}`, ex.message);
            }
        }
    }
}