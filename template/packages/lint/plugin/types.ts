/** oxlint ships the plugin types without exporting them; these aliases reach them. */
import type { RuleTester } from "oxlint/plugins-dev";

export type Context = Parameters<Rule["create"]>[0];
export type Node = Parameters<Context["sourceCode"]["getDeclaredVariables"]>[0];
export type NodeOf<T extends Node["type"]> = Extract<Node, { type: T }>;
export type Rule = Extract<Parameters<RuleTester["run"]>[1], { create: unknown }>;
