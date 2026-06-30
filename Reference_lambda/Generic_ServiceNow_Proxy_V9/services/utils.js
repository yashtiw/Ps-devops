exports.removeSpecialChars = function removeSpecialChars(str) {
  if (
    /<(?=.*? .*?\/ ?>|br|hr|input|!--|wbr)[a-z]+.*?>|<([a-z]+).*?<\/\1>/i.test(
      str
    )
  ) {
    return "";
  }
  if (!str) return str;
  console.log("Removing Special Char from: " + str);
  let newStr = str
    .replace(/\\r?\\n|\\r|\\n/g, "")
    .replace(/[^a-zA-ZÀ-ú0-9,. ]/g, "")
    .replace(/\s\s+/g, " ")
    .replace(/@/g, "")
    .trim();
  console.log("Remove Special Char result" + newStr);
  return newStr;
};

exports.convertNumbersInReadable = function convertNumbersInReadable(str) {
  try {
    let newStr = str;
    (newStr.match(/([0-9]){5,}/g) || []).map(
      (m) => (newStr = newStr.replace(m, m.split("").join(" ")))
    );
    return newStr;
  } catch (e) {
    console.log("Error converting numbers to readable format");
    return str;
  }
};

exports.formatPhoneNumber = function formatPhoneNumber(phoneNumber) {
  console.log("formatPhoneNumber: " + phoneNumber);
  if (!phoneNumber) throw new Error("Invalid Request: Phone Number Missing");
  if (phoneNumber.length < 10) {
    return { format1: phoneNumber, format2: phoneNumber, raw: phoneNumber };
  } else {
    // extract the last 10 digits
    phoneNumber = phoneNumber.slice(Math.max(phoneNumber.length - 10, 0));
    console.log(
      "Extracted last 10 digits of input phone number: " + phoneNumber
    );

    let format1 = `(${phoneNumber.slice(0, 3)}) ${phoneNumber.slice(
      3,
      6
    )}-${phoneNumber.slice(6, phoneNumber.length)}`;
    let format2 = `${phoneNumber.slice(0, 3)}-${phoneNumber.slice(
      3,
      6
    )}-${phoneNumber.slice(6, phoneNumber.length)}`;
    let format3 = `(${phoneNumber.slice(0, 3)})${phoneNumber.slice(
      3,
      6
    )}-${phoneNumber.slice(6, phoneNumber.length)}`;
    let raw = phoneNumber; // %2B is encoding of +, so its +1 append to get e164 format
    console.log(
      "Return from formatPhoneNumnber: " +
      JSON.stringify({ format1, format2, format3, raw })
    );
    return { format1, format2, format3, raw };
  }
};

exports.maskString = (str, pattern) => {
  let i = 0;
  const padded = pattern.replace(/X/g, () => {
    return str[i++];
  });
  return padded;
};

exports.waitFor = (method, params, max) => {
  return new Promise((resolve, reject) => {
    method(params).then((data) => {
      clearInterval(interval);
      console.log("data", data);
      resolve(data);
    });
    let counter = 0;
    const interval = setInterval(() => {
      if (counter >= max) {
        console.log("Resolving due to counter", counter);
        resolve({
          status: "Falied due to timeout",
          statusCode: 408,
          success: false,
        });
        clearInterval(interval);
      }
      counter += 100;
    }, 100);
  });
};

exports.replaceVariables = (requestString, variables) => {
  let replacesRequestString = requestString;
  if (Object.keys(variables).length > 0) {
    console.log("requestString before replacing", replacesRequestString);
    for (const key of Object.keys(variables)) {
      const regexp = new RegExp(`{{${key}}}`, "g");
      replacesRequestString = replacesRequestString.replace(
        regexp,
        variables[key]
      );
    }
    console.log("New query after replacing", replacesRequestString);
  }
  return replacesRequestString;
};

exports.isHTML = (str) => {
  var reg = new RegExp(/<\/?[a-z][\s\S]*?>/i);
  return reg.test((str.toString()));
} 