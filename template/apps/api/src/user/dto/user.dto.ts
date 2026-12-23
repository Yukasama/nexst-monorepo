import { Field, ID, ObjectType, registerEnumType } from "@nestjs/graphql";
import { UserRole } from "#src/generated/prisma/client.js";

registerEnumType(UserRole, { name: "UserRole" });

@ObjectType("User")
export class UserDto {
  @Field()
  createdAt: Date;

  @Field()
  email: string;

  @Field()
  emailVerified: boolean;

  @Field(() => ID)
  id: string;

  @Field(() => String, { nullable: true })
  image: null | string;

  @Field(() => String, { nullable: true })
  name: null | string;

  @Field(() => [UserRole])
  role: UserRole[];
}
