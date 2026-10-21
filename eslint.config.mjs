import fioriTools from '@sap-ux/eslint-plugin-fiori-tools';

export default [
    {
        ignores: ["webapp/lib/**", "dist/**", "node_modules/**"]
    },
    ...fioriTools.configs.recommended
];
