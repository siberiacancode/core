import ts from 'typescript';

export const addJsDoc = (node: ts.Node, description?: string, deprecated?: boolean) => {
  if (!description && !deprecated) return;

  const text = [description, deprecated && '@deprecated'].filter(Boolean).join('\n');
  ts.addSyntheticLeadingComment(
    node,
    ts.SyntaxKind.MultiLineCommentTrivia,
    `*\n * ${text.replaceAll('*/', '* /').replaceAll('\n', '\n * ')}\n `,
    true
  );
};
