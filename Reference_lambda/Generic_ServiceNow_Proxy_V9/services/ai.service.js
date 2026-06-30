exports.matchUsingAI = async function (additionalUserPrompt, filterFields, phrase, records, primaryKey, recordLimit) {
    console.log("matchUsingAI", phrase, records);
    const apiKey = process.env.AZURE_OPENAI_API_KEY;
    const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
    const deploymentName = process.env.AZURE_OPENAI_DEPLOYMENT_NAME; // e.g. 'gpt-4o'
    const apiVersion = '2024-02-15-preview';

    try {
        let recordsToFilter = [];
        if (filterFields && Array.isArray(filterFields) && filterFields.length > 0 && primaryKey) {
            recordsToFilter = records.map(record => {
                const obj = { [primaryKey]: record[primaryKey] };
                let hasData = false;
                filterFields.forEach(field => {
                    if (record[field] !== undefined && record[field] !== null && record[field] !== "") {
                        hasData = true;
                        obj[field] = record[field];
                    }
                });
                return hasData ? obj : null;
            }).filter(Boolean);
        } else {
            recordsToFilter = records;
        }
        console.log('Records for AI filtering: ', recordsToFilter);
        const systemPrompt = `I will give you the phrase spoken by the customer, I want you to identify the matching records from the array of records provided below.`;
        let userPrompt = `
            ${additionalUserPrompt}
            phrase = ${phrase}
            records = ${JSON.stringify(recordsToFilter)}
            Answer only in json without code block notation, with the below format. `
        if (primaryKey) {
            userPrompt += `Use ${primaryKey} as the primary key when returning back the array of primary keys of matching records in the following format, `;
            userPrompt += `[key1, key2, key3, ...]`
        } else {
            userPrompt += `[MATCHING_RECORDS], Give me all the attributes for all the matched records.`;
        }
        console.log("AI Prompt", systemPrompt + "\n" + userPrompt);

        const requestData = {
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ],
            temperature: 0.2,
            top_p: 0.1
        };
        const response = await fetch(
            `${endpoint}/openai/deployments/${deploymentName}/chat/completions?api-version=${apiVersion}`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'api-key': apiKey
                },
                body: JSON.stringify(requestData)
            }
        );

        console.log("response", response);

        if (!response.ok) {
            console.log("Error occured at AI")
            const errorText = await response.text();
            console.log(errorText)
            return {
                statusCode: response.status,
                body: JSON.stringify({ error: errorText })
            };
            return records;
        } else {
            const jsonResponse = await response.json();
            console.log("response JSON from AI", jsonResponse);
            console.log("response STRING from AI", JSON.stringify(jsonResponse));

            let result;
            console.log("primaryKey", primaryKey);
            let data;
            if (primaryKey !== '') {
                console.log("Entering PK");
                data = jsonResponse;
                console.log("data from AI PK", JSON.stringify(data));
                const answer = data.choices[0].message.content.trim();
                primaryKeys = JSON.parse(answer);
                console.log("records", records);
                result = records.filter(r =>
                    primaryKeys.some(pk => pk.toLowerCase() === String(r[primaryKey]).toLowerCase())
                );
                console.log("Result", result);
            } else {
                data = jsonResponse;
                console.log("data from AI", data);
                const answer = data.choices[0].message.content.trim();
                result = JSON.parse(answer);
                console.log("Answer", aiResponse);
            }
            return result.slice(0, recordLimit)
        }

    } catch (error) {
        return records;
    }
}