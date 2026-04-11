const axios = require('axios');

/**
 * Send a WhatsApp template message using Meta Graph API
 * @param {string} to - Recipient phone number (with country code, no +)
 * @param {string} templateName - Name of the pre-approved Meta template
 * @param {Array} parameters - List of parameters for the template components
 */
const sendTemplateMessage = async (to, templateName, parameters = []) => {
    const token = process.env.WHATSAPP_TOKEN;
    const phoneNumberId = process.env.PHONE_NUMBER_ID;

    if (!token || !phoneNumberId) {
        console.warn("WhatsApp credentials missing in .env. SMS not sent.");
        return { success: false, error: "Credentials missing" };
    }

    const url = `https://graph.facebook.com/v17.0/${phoneNumberId}/messages`;

    try {
        const response = await axios.post(url, {
            messaging_product: "whatsapp",
            to: to,
            type: "template",
            template: {
                name: templateName,
                language: { code: "en_US" }, // Adjust as needed
                components: [
                    {
                        type: "body",
                        parameters: parameters.map(p => ({ type: "text", text: String(p) }))
                    }
                ]
            }
        }, {
            headers: {
                "Authorization": `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });

        return { success: true, data: response.data };
    } catch (error) {
        console.error("WhatsApp API Error:", error.response?.data || error.message);
        return { success: false, error: error.response?.data || error.message };
    }
};

module.exports = { sendTemplateMessage };
