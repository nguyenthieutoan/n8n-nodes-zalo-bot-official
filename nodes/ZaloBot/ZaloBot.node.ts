import {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	NodeOperationError,
} from 'n8n-workflow';
import { zaloBotApiMultipartRequest, zaloBotApiRequest } from './GenericFunctions';

export class ZaloBot implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Zalo Bot',
		name: 'zaloBot',
		icon: 'file:zalo-bot-icon.png',
		group: ['transform'],
		version: [1, 2],
		defaultVersion: 2,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Send messages, photos, files, voice, and manage interactions on the Zalo Bot platform',
		defaults: {
			name: 'Zalo Bot',
		},
		usableAsTool: true,
		inputs: ['main'],
		outputs: ['main'],
		credentials: [
			{
				name: 'zaloBotApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Message',
						value: 'message',
					},
					{
						name: 'Bot',
						value: 'botInfo',
					},
				],
				default: 'message',
			},
			// Message Operations
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: {
					show: {
						resource: ['message'],
					},
				},
				options: [
					{
						name: 'Send Text Message',
						value: 'sendMessage',
						description: 'Send a plain text or rich text message',
						action: 'Send a text message',
					},
					{
						name: 'Send Photo',
						value: 'sendPhoto',
						description: 'Send a photo from a public URL or binary file upload',
						action: 'Send a photo',
					},
					{
						name: 'Send File',
						value: 'sendFile',
						description: 'Send a document, archive, or image file via URL or binary upload',
						action: 'Send a file',
					},
					{
						name: 'Send Sticker',
						value: 'sendSticker',
						description: 'Send an expressive sticker from Zalo',
						action: 'Send a sticker',
					},
					{
						name: 'Send Voice Message',
						value: 'sendVoice',
						description: 'Send an audio file (.aac format, max 16MB) to a 1-1 or group chat',
						action: 'Send a voice message',
					},
					{
						name: 'Send Chat Action',
						value: 'sendChatAction',
						description: 'Send a simulated chat action status (e.g. typing, uploading photo)',
						action: 'Send a chat action',
					},
				],
				default: 'sendMessage',
			},
			// Bot Info & Diagnostics Operations
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: {
					show: {
						resource: ['botInfo'],
					},
				},
				options: [
					{
						name: 'Get Info',
						value: 'getMe',
						description: 'Get basic details about the authenticated Bot',
						action: 'Get bot info',
					},
					{
						name: 'Get Webhook Info',
						value: 'getWebhookInfo',
						description: 'Get current webhook configuration and status',
						action: 'Get webhook info',
					},
					{
						name: 'Test Webhook',
						value: 'testWebhook',
						description: 'Send a diagnostic test request to the currently configured webhook URL',
						action: 'Test webhook',
					},
				],
				default: 'getMe',
			},
			// Parameters for Message Resource
			{
				displayName: 'Chat ID',
				name: 'chatId',
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
					},
				},
				default: '',
				description: 'The unique identifier of the recipient user or group chat',
			},
			{
				displayName: 'Text',
				name: 'text',
				type: 'string',
				typeOptions: {
					rows: 4,
				},
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['sendMessage'],
					},
				},
				default: '',
				description: 'The content of the text message (maximum 2000 characters)',
			},
			// Version 1.0: Parse Mode is a root property
			{
				displayName: 'Parse Mode',
				name: 'parseMode',
				type: 'options',
				options: [
					{ name: 'None (Plain Text)', value: 'none' },
					{ name: 'Markdown', value: 'markdown' },
					{ name: 'HTML', value: 'html' },
				],
				displayOptions: {
					show: {
						'@version': [1],
						resource: ['message'],
						operation: ['sendMessage'],
					},
				},
				default: 'none',
				description: 'Select formatting parser mode for rich text support',
			},
			// Version 2: parseMode & textStyles inside additionalFields collection (Progressive Disclosure)
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: {
					show: {
						'@version': [2],
						resource: ['message'],
						operation: ['sendMessage'],
					},
				},
				options: [
					{
						displayName: 'Parse Mode',
						name: 'parseMode',
						type: 'options',
						options: [
							{ name: 'None (Plain Text)', value: 'none' },
							{ name: 'Markdown', value: 'markdown' },
							{ name: 'HTML', value: 'html' },
						],
						default: 'none',
						description: 'Select formatting parser mode for rich text support',
					},
					{
						displayName: 'Text Styles (JSON)',
						name: 'textStyles',
						type: 'json',
						default: '',
						description: 'JSON array of style runs applied to raw text (UTF-16 offsets, e.g. [{"start": 0, "len": 5, "st": ["b"]}]). Ignored if \'parseMode\' is set.',
					},
				],
			},
			// Media Input Source selector (URL vs Binary File) for sendPhoto, sendFile, sendVoice
			{
				displayName: 'Input Type',
				name: 'inputType',
				type: 'options',
				options: [
					{
						name: 'URL',
						value: 'url',
						description: 'Provide a public HTTPS URL pointing directly to the media file',
					},
					{
						name: 'Binary File',
						value: 'binary',
						description: 'Upload a binary file from the incoming n8n item via multipart/form-data',
					},
				],
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['sendPhoto', 'sendFile', 'sendVoice'],
					},
				},
				default: 'url',
				description: 'Choose whether to send via a public HTTPS URL or direct binary file upload',
			},
			{
				displayName: 'Photo URL',
				name: 'photoUrl',
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['sendPhoto'],
						inputType: ['url'],
					},
				},
				default: '',
				description: 'The public HTTPS URL of the image file to send (max 2MB; JPEG, PNG, WebP)',
			},
			{
				displayName: 'File URL',
				name: 'fileUrl',
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['sendFile'],
						inputType: ['url'],
					},
				},
				default: '',
				description: 'The public HTTPS URL of the document, archive, or image file to send (max 20MB)',
			},
			{
				displayName: 'Voice URL',
				name: 'voiceUrl',
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['sendVoice'],
						inputType: ['url'],
					},
				},
				default: '',
				description: 'The public HTTPS URL of the audio file (.aac format only, max 16MB)',
			},
			{
				displayName: 'Input Binary Field',
				name: 'binaryPropertyName',
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['sendPhoto', 'sendFile', 'sendVoice'],
						inputType: ['binary'],
					},
				},
				default: 'data',
				description: 'Name of the binary property containing the file to upload (Photo: max 10MB; File: max 50MB; Voice .aac: max 16MB)',
			},
			// Version 1.0: Caption is a root property for sendPhoto
			{
				displayName: 'Caption',
				name: 'caption',
				type: 'string',
				displayOptions: {
					show: {
						'@version': [1],
						resource: ['message'],
						operation: ['sendPhoto'],
					},
				},
				default: '',
				description: 'The description caption to display beneath the image',
			},
			// Version 2: caption inside additionalFields collection for sendPhoto
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: {
					show: {
						'@version': [2],
						resource: ['message'],
						operation: ['sendPhoto'],
					},
				},
				options: [
					{
						displayName: 'Caption',
						name: 'caption',
						type: 'string',
						typeOptions: {
							rows: 2,
						},
						default: '',
						description: 'The description caption to display beneath the image (maximum 2000 characters)',
					},
				],
			},
			// Additional Fields for sendFile
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['sendFile'],
					},
				},
				options: [
					{
						displayName: 'Caption',
						name: 'caption',
						type: 'string',
						typeOptions: {
							rows: 2,
						},
						default: '',
						description: 'Optional caption to accompany the file (maximum 2000 characters)',
					},
					{
						displayName: 'File Name',
						name: 'fileName',
						type: 'string',
						default: '',
						description: 'Custom display name for the file (maximum 255 characters)',
					},
				],
			},
			{
				displayName: 'Sticker ID',
				name: 'stickerId',
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['sendSticker'],
					},
				},
				default: '',
				description: 'The identifier of the sticker from stickers.zaloapp.com library',
			},
			{
				displayName: 'Action',
				name: 'action',
				type: 'options',
				options: [
					{ name: 'Typing', value: 'typing' },
					{ name: 'Upload Photo', value: 'upload_photo' },
					{ name: 'Record Voice', value: 'record_voice' },
				],
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['sendChatAction'],
					},
				},
				default: 'typing',
				description: 'Trigger simulated bot activity indicators',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const nodeVersion = this.getNode().typeVersion;

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;

				let response: any;

				if (resource === 'message') {
					const chatId = (this.getNodeParameter('chatId', i) as string).trim();

					if (operation === 'sendMessage') {
						const text = this.getNodeParameter('text', i) as string;
						const body: Record<string, any> = {
							chat_id: chatId,
							text,
						};

						let parseMode = 'none';
						let rawTextStyles: unknown;
						if (nodeVersion === 1) {
							parseMode = this.getNodeParameter('parseMode', i) as string;
						} else {
							const additionalFields = this.getNodeParameter('additionalFields', i, {}) as Record<string, any>;
							if (additionalFields.parseMode) {
								parseMode = additionalFields.parseMode as string;
							}
							rawTextStyles = additionalFields.textStyles;
						}

						if (parseMode !== 'none') {
							body.parse_mode = parseMode;
						} else if (rawTextStyles !== undefined && rawTextStyles !== '') {
							let parsedStyles: unknown = rawTextStyles;
							if (typeof rawTextStyles === 'string') {
								try {
									parsedStyles = JSON.parse(rawTextStyles);
								} catch {
									throw new NodeOperationError(
										this.getNode(),
										"Invalid JSON provided in 'textStyles'. Expected a JSON array of style objects.",
										{ itemIndex: i },
									);
								}
							}
							if (!Array.isArray(parsedStyles)) {
								throw new NodeOperationError(
									this.getNode(),
									"Invalid 'textStyles' value. Expected an array of style objects.",
									{ itemIndex: i },
								);
							}
							body.text_styles = parsedStyles;
						}

						response = await zaloBotApiRequest.call(this, 'POST', '/sendMessage', body);
					} else if (operation === 'sendPhoto') {
						const inputType = this.getNodeParameter('inputType', i, 'url') as string;

						let caption = '';
						if (nodeVersion === 1) {
							caption = this.getNodeParameter('caption', i, '') as string;
						} else {
							const additionalFields = this.getNodeParameter('additionalFields', i, {}) as Record<string, any>;
							if (additionalFields.caption) {
								caption = additionalFields.caption as string;
							}
						}

						if (inputType === 'binary') {
							const binaryPropertyName = this.getNodeParameter('binaryPropertyName', i, 'data') as string;
							const binaryData = this.helpers.assertBinaryData(i, binaryPropertyName);
							const buffer = await this.helpers.getBinaryDataBuffer(i, binaryPropertyName);

							const fields: Record<string, string> = { chat_id: chatId };
							if (caption) {
								fields.caption = caption;
							}

							response = await zaloBotApiMultipartRequest.call(this, '/sendPhoto', fields, {
								name: 'photo',
								buffer,
								filename: binaryData.fileName || 'photo.jpg',
								contentType: binaryData.mimeType || 'image/jpeg',
							});
						} else {
							const photoUrl = this.getNodeParameter('photoUrl', i) as string;
							const body: Record<string, any> = {
								chat_id: chatId,
								photo: photoUrl,
							};
							if (caption) {
								body.caption = caption;
							}
							response = await zaloBotApiRequest.call(this, 'POST', '/sendPhoto', body);
						}
					} else if (operation === 'sendFile') {
						const inputType = this.getNodeParameter('inputType', i, 'url') as string;
						const additionalFields = this.getNodeParameter('additionalFields', i, {}) as Record<string, any>;
						const caption = (additionalFields.caption as string) || '';
						const fileName = (additionalFields.fileName as string) || '';

						if (inputType === 'binary') {
							const binaryPropertyName = this.getNodeParameter('binaryPropertyName', i, 'data') as string;
							const binaryData = this.helpers.assertBinaryData(i, binaryPropertyName);
							const buffer = await this.helpers.getBinaryDataBuffer(i, binaryPropertyName);

							const fields: Record<string, string> = { chat_id: chatId };
							if (fileName) {
								fields.file_name = fileName;
							}
							if (caption) {
								fields.caption = caption;
							}

							response = await zaloBotApiMultipartRequest.call(this, '/sendFile', fields, {
								name: 'file',
								buffer,
								filename: fileName || binaryData.fileName || 'file',
								contentType: binaryData.mimeType || 'application/octet-stream',
							});
						} else {
							const fileUrl = this.getNodeParameter('fileUrl', i) as string;
							const body: Record<string, any> = {
								chat_id: chatId,
								file_url: fileUrl,
							};
							if (fileName) {
								body.file_name = fileName;
							}
							if (caption) {
								body.caption = caption;
							}
							response = await zaloBotApiRequest.call(this, 'POST', '/sendFile', body);
						}
					} else if (operation === 'sendSticker') {
						const stickerId = this.getNodeParameter('stickerId', i) as string;
						response = await zaloBotApiRequest.call(this, 'POST', '/sendSticker', {
							chat_id: chatId,
							sticker: stickerId,
						});
					} else if (operation === 'sendVoice') {
						const inputType = this.getNodeParameter('inputType', i, 'url') as string;

						if (inputType === 'binary') {
							const binaryPropertyName = this.getNodeParameter('binaryPropertyName', i, 'data') as string;
							const binaryData = this.helpers.assertBinaryData(i, binaryPropertyName);
							const buffer = await this.helpers.getBinaryDataBuffer(i, binaryPropertyName);

							response = await zaloBotApiMultipartRequest.call(
								this,
								'/sendVoice',
								{ chat_id: chatId },
								{
									name: 'voice',
									buffer,
									filename: binaryData.fileName || 'voice.aac',
									contentType: binaryData.mimeType || 'audio/aac',
								},
							);
						} else {
							const voiceUrl = this.getNodeParameter('voiceUrl', i) as string;
							response = await zaloBotApiRequest.call(this, 'POST', '/sendVoice', {
								chat_id: chatId,
								voice_url: voiceUrl,
							});
						}
					} else if (operation === 'sendChatAction') {
						const action = this.getNodeParameter('action', i) as string;
						response = await zaloBotApiRequest.call(this, 'POST', '/sendChatAction', {
							chat_id: chatId,
							action,
						});
					}
				} else if (resource === 'botInfo') {
					if (operation === 'getMe') {
						response = await zaloBotApiRequest.call(this, 'POST', '/getMe', {});
					} else if (operation === 'getWebhookInfo') {
						response = await zaloBotApiRequest.call(this, 'POST', '/getWebhookInfo', {});
					} else if (operation === 'testWebhook') {
						response = await zaloBotApiRequest.call(this, 'POST', '/testWebhook', {});
					}
				}

				const rawResult = response?.result;
				const jsonOutput: IDataObject =
					rawResult !== null && typeof rawResult === 'object' && !Array.isArray(rawResult)
						? (rawResult as IDataObject)
						: ((response && typeof response === 'object' ? response : { result: response }) as IDataObject);

				returnData.push({
					json: jsonOutput,
					pairedItem: {
						item: i,
					},
				});
			} catch (error) {
				if (this.continueOnFail()) {
					const errorMessage = error instanceof Error ? error.message : String(error);
					returnData.push({ json: { error: errorMessage }, pairedItem: { item: i } });
					continue;
				}
				throw error;
			}
		}

		return [returnData];
	}
}
