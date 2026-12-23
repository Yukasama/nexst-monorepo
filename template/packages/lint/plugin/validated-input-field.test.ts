import { tester } from "./tester.ts";
import { validatedInputField } from "./validated-input-field.ts";

const imports = `import { Field, InputType, ArgsType, ObjectType } from "@nestjs/graphql";\nimport { Allow, IsOptional, IsUUID } from "class-validator";\n`;

tester.run("validated-input-field", validatedInputField, {
  invalid: [
    {
      code: `${imports}@InputType() class A { @Field(() => GraphQLJSON) answer: unknown; }`,
      errors: 1,
    },
    {
      code: `${imports}@ArgsType() class A { @IsUUID() @Field() id: string; @Field() name: string; }`,
      errors: 1,
    },
    {
      code: `${imports}@InputType("Named") class A { @Field() @Type(() => Date) at: Date; }`,
      errors: 1,
    },
    {
      code: `${imports}import { ValidateNested } from "class-validator";\n@InputType() class A { @Field(() => [B]) @IsArray() @ValidateNested({ each: true }) items: B[]; }`,
      errors: [{ messageId: "untypedNested" }],
    },
  ],
  valid: [
    `${imports}@InputType() class A { @Field(() => GraphQLJSON) @Allow() answer: unknown; }`,
    `${imports}@InputType() class A { @Field({ nullable: true }) @IsOptional() note?: string; }`,
    `${imports}@ObjectType() class A { @Field() name: string; }`,
    `${imports}@InputType() class A { helper = 1; }`,
    `${imports}import { ValidateNested } from "class-validator";\n@InputType() class A { @Field(() => [B]) @Type(() => B) @ValidateNested({ each: true }) items: B[]; }`,
  ],
});
