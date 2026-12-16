import "reflect-metadata";
import { parseArgs } from "node:util";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "../app.module";
import { MailMessage } from "./mail-message";
import { MailService } from "./mail.service";

function sampleMessage(to: string, sentAt: Date): MailMessage {
	const when = sentAt.toISOString();
	return {
		to,
		subject: "Teste de envio do BluPrint",
		html: `<p>Este é um e-mail de teste do BluPrint, enviado em ${when}.</p><p>Se ele chegou, o envio de e-mails está funcionando.</p>`,
		text: `Este é um e-mail de teste do BluPrint, enviado em ${when}.\n\nSe ele chegou, o envio de e-mails está funcionando.`,
		idempotencyKey: `mail-test/${when}`,
		template: "mail-test",
	};
}

async function main(): Promise<void> {
	const { values } = parseArgs({ options: { to: { type: "string" } } });
	if (!values.to) {
		throw new Error("pass the recipient: mail:test -- --to <address>");
	}

	const app = await NestFactory.createApplicationContext(AppModule, {
		logger: ["error", "warn"],
	});
	try {
		const { messageId } = await app
			.get(MailService)
			.send(sampleMessage(values.to, new Date()));
		console.log(`mail:test: sent, messageId=${messageId}`);
	} finally {
		await app.close();
	}
}

main().catch((error: unknown) => {
	console.error(
		`mail:test: ${error instanceof Error ? error.message : String(error)}`,
	);
	process.exit(1);
});
