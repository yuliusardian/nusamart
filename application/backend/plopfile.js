import { execSync } from 'child_process';
import path from 'path';

const targetDirectory = path.join(process.cwd(), '.');

export default function (plop) {
	plop.setGenerator("crud", {
		description: "Generate Basic CRUD in Clean Architecture & CQRS Pattern.",
		prompts: [
			{
				type: "input",
				name: "modelName",
				message: "Input the model name",
			},
		],
		actions: [
			{
				type: "add",
				path: "src/domain/model/{{dashCase modelName}}/{{dashCase modelName}}.interface.ts",
				templateFile: "plop-templates/domain/model/interface.hbs",
			},
			{
				type: "add",
				path: "src/domain/model/{{dashCase modelName}}/{{dashCase modelName}}.model.ts",
				templateFile: "plop-templates/domain/model/model.hbs",
			},
			{
				type: "add",
				path: "src/domain/repositories/{{dashCase modelName}}/{{dashCase modelName}}.repository.interface.ts",
				templateFile: "plop-templates/domain/repositories/repository.hbs",
			},
			{
				type: "add",
				path: "src/infrastructure/entity/{{dashCase modelName}}/{{dashCase modelName}}.entity.ts",
				templateFile: "plop-templates/infrastructure/entity/entity.hbs",
			},
			{
				type: "add",
				path: "src/infrastructure/repositories/{{dashCase modelName}}/{{dashCase modelName}}.repository.ts",
				templateFile: "plop-templates/infrastructure/repositories/repository.hbs",
			},

			{
				type: 'append',
				path: 'src/infrastructure/repositories/repositories.module.ts',
				pattern: /exports:\s*\[/,
				template: `    {{pascalCase modelName}}Repository,`
			},
			{
				type: 'append',
				path: 'src/infrastructure/repositories/repositories.module.ts',
				pattern: /providers:\s*\[/,
				template: `    {{pascalCase modelName}}Repository,`
			},
			{
				type: 'append',
				path: 'src/infrastructure/repositories/repositories.module.ts',
				pattern: /TypeOrmModule\.forFeature\(\[/,
				template: `    {{pascalCase modelName}}Entity,`
			},
			{
				type: 'append',
				path: 'src/infrastructure/repositories/repositories.module.ts',
				pattern: /(^import.*\n)+/,
				template: `import { {{pascalCase modelName}}Repository } from './{{dashCase modelName}}/{{dashCase modelName}}.repository.js';`
			},
			{
				type: 'append',
				path: 'src/infrastructure/repositories/repositories.module.ts',
				pattern: /(^import.*\n)+/,
				template: `import { {{pascalCase modelName}}Entity } from '../entity/{{dashCase modelName}}/{{dashCase modelName}}.entity.js';`
			},

			// Command, Handler.
			{
				type: "add",
				path: "src/use-cases/{{dashCase modelName}}/command/impl/{{dashCase modelName}}-create.command.ts",
				templateFile: "plop-templates/use-cases/model-name-use-case/command/impl/create.command.hbs",
			},
			{
				type: "add",
				path: "src/use-cases/{{dashCase modelName}}/command/impl/{{dashCase modelName}}-delete-by-id.command.ts",
				templateFile: "plop-templates/use-cases/model-name-use-case/command/impl/delete-by-id.command.hbs",
			},
			{
				type: "add",
				path: "src/use-cases/{{dashCase modelName}}/command/impl/{{dashCase modelName}}-update-by-id.command.ts",
				templateFile: "plop-templates/use-cases/model-name-use-case/command/impl/update-by-id.command.hbs",
			},

			{
				type: "add",
				path: "src/use-cases/{{dashCase modelName}}/command/handler/{{dashCase modelName}}-create.handler.ts",
				templateFile: "plop-templates/use-cases/model-name-use-case/command/handler/create.handler.hbs",
			},
			{
				type: "add",
				path: "src/use-cases/{{dashCase modelName}}/command/handler/{{dashCase modelName}}-delete-by-id.handler.ts",
				templateFile: "plop-templates/use-cases/model-name-use-case/command/handler/delete-by-id.handler.hbs",
			},
			{
				type: "add",
				path: "src/use-cases/{{dashCase modelName}}/command/handler/{{dashCase modelName}}-update-by-id.handler.ts",
				templateFile: "plop-templates/use-cases/model-name-use-case/command/handler/update-by-id.handler.hbs",
			},

			// Query, Handler.
			{
				type: "add",
				path: "src/use-cases/{{dashCase modelName}}/query/impl/{{dashCase modelName}}-find-all.query.ts",
				templateFile: "plop-templates/use-cases/model-name-use-case/query/impl/find-all.query.hbs",
			},
			{
				type: "add",
				path: "src/use-cases/{{dashCase modelName}}/query/impl/{{dashCase modelName}}-find-by-id.query.ts",
				templateFile: "plop-templates/use-cases/model-name-use-case/query/impl/find-by-id.query.hbs",
			},

			{
				type: "add",
				path: "src/use-cases/{{dashCase modelName}}/query/handler/{{dashCase modelName}}-find-all.handler.ts",
				templateFile: "plop-templates/use-cases/model-name-use-case/query/handler/find-all.handler.hbs",
			},
			{
				type: "add",
				path: "src/use-cases/{{dashCase modelName}}/query/handler/{{dashCase modelName}}-find-by-id.handler.ts",
				templateFile: "plop-templates/use-cases/model-name-use-case/query/handler/find-by-id.handler.hbs",
			},

			// Register Proxy in Last.
			{
				type: "add",
				path: "src/infrastructure/use-cases-proxy/register/{{dashCase modelName}}-proxy-register.ts",
				templateFile: "plop-templates/infrastructure/use-cases-proxy/register/proxy-register.hbs",
			},
			{
				type: 'append',
				path: 'src/infrastructure/use-cases-proxy/use-cases-proxy.module.ts',
				pattern: /(^import.*\n)+/,
				template: `import { {{pascalCase modelName}}ProxyRegister } from './register/{{dashCase modelName}}-proxy-register.js';`
			},
			{
				type: 'append',
				path: 'src/infrastructure/use-cases-proxy/use-cases-proxy.module.ts',
				pattern: /private static useCasesRegisterList:[^=]*=\s*\[/,
				template: `    new {{pascalCase modelName}}ProxyRegister(),`,
				skipIfExists: true,
			},

			{
				type: "add",
				path: "src/domain/dto/http/request/{{dashCase modelName}}/{{dashCase modelName}}-create.dto.interface.ts",
				templateFile: "plop-templates/domain/dto/http/request/model-name-request/create.dto.interface.hbs",
			},
			{
				type: "add",
				path: "src/domain/dto/http/request/{{dashCase modelName}}/{{dashCase modelName}}-update.dto.interface.ts",
				templateFile: "plop-templates/domain/dto/http/request/model-name-request/update.dto.interface.hbs",
			},

			{
				type: "add",
				path: "src/infrastructure/dto/http/request/{{dashCase modelName}}/{{dashCase modelName}}-create.dto.ts",
				templateFile: "plop-templates/infrastructure/dto/http/request/model-name/create.dto.hbs",
			},
			{
				type: "add",
				path: "src/infrastructure/dto/http/request/{{dashCase modelName}}/{{dashCase modelName}}-update.dto.ts",
				templateFile: "plop-templates/infrastructure/dto/http/request/model-name/update.dto.hbs",
			},

			{
				type: "add",
				path: "src/infrastructure/dto/http/response/{{dashCase modelName}}/{{dashCase modelName}}-response.dto.ts",
				templateFile: "plop-templates/infrastructure/dto/http/response/model-name/response.dto.hbs",
			},

			{
				type: "add",
				path: "src/infrastructure/controllers/{{dashCase modelName}}/{{dashCase modelName}}.controller.ts",
				templateFile: "plop-templates/infrastructure/controllers/controller.hbs",
			},
			{
				type: 'append',
				path: 'src/infrastructure/controllers/controllers.module.ts',
				pattern: /(^import.*\n)+/,
				template: `import { {{pascalCase modelName}}Controller } from './{{dashCase modelName}}/{{dashCase modelName}}.controller.js';`
			},
			{
				type: 'append',
				path: 'src/infrastructure/controllers/controllers.module.ts',
				pattern: /controllers:\s*\[/,
				template: `    {{pascalCase modelName}}Controller,`
			},
		],
	})

	plop.setGenerator("routes", {
		description: "Generate and update ROUTES.md with all available backend routes.",
		prompts: [
			{
				type: "confirm",
				name: "restrictive",
				message: "Generate for restrictive HTTP environment (POST fallback paths)?",
				default: false,
			},
		],
		actions: (data) => {
			const flag = data.restrictive ? "--restrictive" : "";
			execSync(`node scripts/list-routes.mjs --markdown ${flag}`, { stdio: "inherit" });
			return ["Successfully generated ROUTES.md"];
		},
	});
};
