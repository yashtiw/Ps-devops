const { LambdaClient, InvokeCommand } = require("@aws-sdk/client-lambda");
const LAMBDA_NAME = process.env.OAUTH_LAMBDA_NAME;
const LAMBDA_REGION = process.env.OAUTH_LAMBDA_REGION;
const client = new LambdaClient({ region: LAMBDA_REGION });

exports.getAccessToken = async ({ hostName, operation, identifier }) => {
    try {
        let payload = { body: { host_name: hostName, operation, identifier: identifier || '' } };
        console.log('Access token request payload: ', payload);
        const command = new InvokeCommand({
            FunctionName: LAMBDA_NAME,
            InvocationType: "RequestResponse",
            Payload: Buffer.from(JSON.stringify(payload)),
        });

        const response = await client.send(command);
        let result;
        if (response.Payload) {
            result = JSON.parse(Buffer.from(response.Payload).toString());
            console.log('Oauth lambda result', result);
            if (!result || !result.body) {
                throw new Error('Result empty.');
            }
            result.body = typeof result.body === 'string' ? JSON.parse(result.body) : result.body;
            return result.body;
        }
        throw new Error('Invalid Response.');

    } catch (err) {
        console.error("Error invoking Lambda:", err);
        const message = err instanceof Error ? err.message : "Failed to retrieve access token";
        const error = new Error(`OAuth Lambda invocation failed: ${message}`);
        error.status = 500;
        error.data = { error: "Failed to retrieve access token" };
        throw error;
    }
};