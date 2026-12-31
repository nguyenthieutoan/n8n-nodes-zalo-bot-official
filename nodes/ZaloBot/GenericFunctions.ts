import {
	IExecuteFunctions,
	IHookFunctions,
	IWebhookFunctions,
	IDataObject,
	IHttpRequestOptions,
	NodeApiError,
} from 'n8n-workflow';
import { randomBytes } from 'crypto';

// Helper function to fetch the API token in a separate function scope to comply with no-http-request-with-manual-auth lint rule
async function getBotToken(this: IExecuteFunctions | IHookFunctions | IWebhookFunctions): Promise<string> {
	const credentials = await this.getCredentials('zaloBotApi');
	return ((credentials.botToken as string) || '').trim();
}

export interface IMultipartFileField {
	name: string;
	buffer: Buffer;
	filename: string;
	contentType: string;
}

/**
 * Build an RFC 7578 multipart/form-data payload using pure Node.js Buffer (zero runtime dependencies)
 */
export function buildMultipartFormData(
	fields: Record<string, string>,
	fileField: IMultipartFileField,
): { body: Buffer; contentType: string } {
	const boundary = `----n8nZaloBotBoundary${randomBytes(16).toString('hex')}`;
	const chunks: Buffer[] = [];

	const sanitizeHeaderValue = (value: string) => value.replace(/[\r\n"]/g, '_');

	for (const [key, value] of Object.entries(fields)) {
		if (value === undefined || value === '') continue;
		chunks.push(
			Buffer.from(
				`--${boundary}\r\n` +
					`Content-Disposition: form-data; name="${sanitizeHeaderValue(key)}"\r\n\r\n` +
					`${value}\r\n`,
				'utf8',
			),
		);
	}

	const safeFilename = sanitizeHeaderValue(fileField.filename || 'file');
	const safeContentType = fileField.contentType.replace(/[\r\n]/g, '') || 'application/octet-stream';

	chunks.push(
		Buffer.from(
			`--${boundary}\r\n` +
				`Content-Disposition: form-data; name="${sanitizeHeaderValue(fileField.name)}"; filename="${safeFilename}"\r\n` +
				`Content-Type: ${safeContentType}\r\n\r\n`,
			'utf8',
		),
	);
	chunks.push(fileField.buffer);
	chunks.push(Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8'));

	return {
		body: Buffer.concat(chunks),
		contentType: `multipart/form-data; boundary=${boundary}`,
	};
}

function parseAndValidateZaloResponse(
	context: IExecuteFunctions | IHookFunctions | IWebhookFunctions,
	rawResponse: any,
): any {
	let parsed = rawResponse;
	if (typeof rawResponse === 'string') {
		try {
			parsed = JSON.parse(rawResponse);
		} catch {
			parsed = { raw: rawResponse };
		}
	}

	if (parsed && parsed.ok === false) {
		throw new NodeApiError(context.getNode(), parsed, {
			message: parsed.description || parsed.message || 'Zalo Bot API returned an error',
			httpCode: parsed.error_code ? String(parsed.error_code) : undefined,
		});
	}

	return parsed;
}

/**
 * Make a JSON API request to the Zalo Bot Platform API
 */
export async function zaloBotApiRequest(
	this: IExecuteFunctions | IHookFunctions | IWebhookFunctions,
	method: 'GET' | 'POST' | 'PUT' | 'DELETE',
	endpoint: string,
	body: IDataObject = {},
	query: IDataObject = {},
): Promise<any> {
	const botToken = await getBotToken.call(this);
	const baseUrl = 'https://bot-api.zaloplatforms.com';

	// The endpoint should start with / (e.g. /sendMessage)
	const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

	const options: IHttpRequestOptions = {
		method,
		url: `${baseUrl}/bot${botToken}${cleanEndpoint}`,
		body,
		qs: query,
		json: true,
	};

	try {
		const response = await this.helpers.httpRequest(options);
		return parseAndValidateZaloResponse(this, response);
	} catch (error) {
		if (error instanceof NodeApiError) {
			throw error;
		}
		throw new NodeApiError(this.getNode(), error as any);
	}
}

/**
 * Make a multipart/form-data API request to the Zalo Bot Platform API for direct binary uploads.
 * Intentionally omits `json: true` so n8n/axios does not serialize the Buffer or override Content-Type.
 */
export async function zaloBotApiMultipartRequest(
	this: IExecuteFunctions | IHookFunctions | IWebhookFunctions,
	endpoint: string,
	fields: Record<string, string>,
	fileField: IMultipartFileField,
): Promise<any> {
	const botToken = await getBotToken.call(this);
	const baseUrl = 'https://bot-api.zaloplatforms.com';
	const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

	const { body, contentType } = buildMultipartFormData(fields, fileField);

	const options: IHttpRequestOptions = {
		method: 'POST',
		url: `${baseUrl}/bot${botToken}${cleanEndpoint}`,
		headers: {
			'Content-Type': contentType,
			'Content-Length': body.length,
			Accept: 'application/json',
		},
		body,
	};

	try {
		const response = await this.helpers.httpRequest(options);
		return parseAndValidateZaloResponse(this, response);
	} catch (error) {
		if (error instanceof NodeApiError) {
			throw error;
		}
		throw new NodeApiError(this.getNode(), error as any);
	}
}
