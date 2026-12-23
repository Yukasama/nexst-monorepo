import { mutationNeedsErrorHandling } from "./mutation-needs-error-handling.ts";
import { tester } from "./tester.ts";

tester.run("mutation-needs-error-handling", mutationNeedsErrorHandling, {
  invalid: [
    {
      code: `function A() { const { isPending, mutate } = useMutation({ mutationFn, onSuccess }); return <button onClick={() => mutate("x")} />; }`,
      errors: 1,
    },
    {
      code: `function A() { const save = useMutation({ mutationFn }); return <button onClick={() => save.mutate()} disabled={save.isPending} />; }`,
      errors: 1,
    },
    { code: `function A() { useMutation({ mutationFn }); }`, errors: 1 },
  ],
  valid: [
    `function A() { const save = useMutation({ mutationFn, onError: (error) => toast.error(error.message) }); }`,
    `function A() { const { error, mutate } = useMutation({ mutationFn }); }`,
    `function A() { const save = useMutation({ mutationFn }); return save.isError ? <p /> : null; }`,
    `function A() { const save = useMutation({ mutationFn }); return <p>{save.error?.message}</p>; }`,
    `function A() { const save = useMutation({ mutationFn }); save.mutate(1, { onError: show }); }`,
    `function A() { const { mutate } = useMutation({ mutationFn }); mutate(1, { onError: show }); }`,
    `function A() { const save = useMutation({ mutationFn }); const run = async () => { try { await save.mutateAsync(); } catch {} }; }`,
    `function useSave() { return useMutation({ mutationFn }); }`,
    `const useSave = () => useMutation({ mutationFn });`,
    `function A() { const save = useMutation({ mutationFn }); return <Form mutation={save} />; }`,
  ],
});
