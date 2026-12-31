import {
	IHookFunctions,
	IWebhookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookResponseData,
	NodeConnectionTypes,
} from 'n8n-workflow';
import { createHash, timingSafeEqual } from 'crypto';
import { zaloBotApiRequest } from './GenericFunctions';

function deriveSecretToken(botToken: string): string {
	return createHash('sha256')
		.update(botToken.trim())
		.digest('hex')
		.substring(0, 32);
}

function safeTokenEquals(a: string, b: string): boolean {
	const bufA = Buffer.from(a, 'utf8');
	const bufB = Buffer.from(b, 'utf8');
	if (bufA.length !== bufB.length) {
		return false;
	}
	return timingSafeEqual(bufA, bufB);
}

export class ZaloBotTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Zalo Bot Trigger',
		name: 'zaloBotTrigger',
		icon: 'file:zalo-bot-icon.png',
		group: ['trigger'],
		version: [1, 2],
		defaultVersion: 2,
		subtitle: '=Events: {{$parameter["events"] ? $parameter["events"].join(", ") : "All"}}',
		description: 'Trigger a workflow when a real-time message event is received from Zalo',
		defaults: {
			name: 'Zalo Bot Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'zaloBotApi',
				required: true,
			},
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Trigger On',
				name: 'events',
				type: 'multiOptions',
				displayOptions: {
					show: {
						'@version': [2],
					},
				},
				options: [
					{
						name: '*',
						value: '*',
						description: 'All updates',
					},
					{
						name: 'Text Message',
						value: 'message.text.received',
						description: 'Trigger on new incoming text message',
					},
					{
						name: 'Image Message',
						value: 'message.image.received',
						description: 'Trigger on new incoming image message',
					},
					{
						name: 'File Message',
						value: 'message.file.received',
						description: 'Trigger on new incoming file attachment message',
					},
					{
						name: 'Link Message',
						value: 'message.link.received',
						description: 'Trigger on new incoming link message with preview',
					},
					{
						name: 'Sticker Message',
						value: 'message.sticker.received',
						description: 'Trigger on new incoming sticker message',
					},
					{
						name: 'Voice Message',
						value: 'message.voice.received',
						description: 'Trigger on new incoming voice message',
					},
					{
						name: 'Unsupported Message',
						value: 'message.unsupported.received',
						description: 'Trigger on unsupported webhook events (e.g. child protection data masking)',
					},
				],
				default: ['*'],
				required: true,
				description: 'Select which Zalo events will trigger this workflow',
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const webhookUrl = this.getNodeWebhookUrl('default') as string;

				try {
					const response = await zaloBotApiRequest.call(this, 'POST', '/getWebhookInfo');
					if (response && response.ok && response.result && response.result.url) {
						const normalizeUrl = (url: string) => url.replace(/\/+$/, '');
						if (normalizeUrl(response.result.url) === normalizeUrl(webhookUrl)) {
							// Keep static secretToken in sync with the active credential
							const credentials = await this.getCredentials('zaloBotApi');
							const botToken = (credentials.botToken as string) || '';
							const webhookData = this.getWorkflowStaticData('node');
							webhookData.secretToken = deriveSecretToken(botToken);
							return true;
						}
					}
					return false;
				} catch (error) {
					return false;
				}
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const webhookUrl = this.getNodeWebhookUrl('default') as string;
				const credentials = await this.getCredentials('zaloBotApi');
				const botToken = (credentials.botToken as string) || '';

				// Generate a deterministic webhook secret token by hashing the bot token with SHA256
				const secretToken = deriveSecretToken(botToken);

				// Persist secretToken before calling /setWebhook so synchronous verification probes can validate immediately
				const webhookData = this.getWorkflowStaticData('node');
				const previousSecretToken = webhookData.secretToken;
				webhookData.secretToken = secretToken;

				try {
					const response = await zaloBotApiRequest.call(this, 'POST', '/setWebhook', {
						url: webhookUrl,
						secret_token: secretToken,
					});
					if (response && response.ok) {
						return true;
					}
				} catch (error) {
					webhookData.secretToken = previousSecretToken;
					return false;
				}
				webhookData.secretToken = previousSecretToken;
				return false;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				try {
					const response = await zaloBotApiRequest.call(this, 'POST', '/deleteWebhook');
					const webhookData = this.getWorkflowStaticData('node');
					delete webhookData.secretToken;
					return !!(response && response.ok);
				} catch (error) {
					return false;
				}
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const req = this.getRequestObject();
		const headers = req.headers;
		const bodyData = this.getBodyData();
		const nodeVersion = this.getNode().typeVersion;

		// Retrieve saved secret token from static data, falling back to deterministic derivation during initial setWebhook verification
		const webhookData = this.getWorkflowStaticData('node');
		let expectedSecretToken = webhookData.secretToken as string | undefined;
		if (!expectedSecretToken) {
			const credentials = await this.getCredentials('zaloBotApi');
			const botToken = (credentials.botToken as string) || '';
			expectedSecretToken = deriveSecretToken(botToken);
		}

		// Verify origin and validity of the incoming webhook request using constant-time comparison
		const incomingSecretToken = headers['x-bot-api-secret-token'];
		if (
			typeof incomingSecretToken !== 'string' ||
			!expectedSecretToken ||
			!safeTokenEquals(incomingSecretToken, expectedSecretToken)
		) {
			return {
				noWebhookResponse: true,
			};
		}

		const eventPayload = (bodyData?.result || bodyData || {}) as Record<string, any>;
		const eventName = eventPayload.event_name as string | undefined;

		// Acknowledge setWebhook / testWebhook verification probes with HTTP 200 without triggering workflow executions
		if (!eventName || eventName === 'test' || eventName.startsWith('webhook.')) {
			return {
				webhookResponse: { ok: true },
			};
		}

		// Event filtering for Version 2+
		if (nodeVersion >= 2) {
			const events = this.getNodeParameter('events', []) as string[];

			if (events.length > 0 && !events.includes('*')) {
				if (!events.includes(eventName)) {
					// Return HTTP 200 OK so Zalo does not retry or suspend the webhook for intentionally filtered events
					return {
						webhookResponse: { ok: true },
					};
				}
			}
		}

		// Format received event payload to pass it along the n8n execution pipeline
		return {
			workflowData: [
				this.helpers.returnJsonArray(eventPayload),
			],
		};
	}
}
