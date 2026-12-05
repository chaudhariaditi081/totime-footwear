# React + Vite

## Checkout payment status

The React checkout currently offers Cash on Delivery only. Demo orders are saved in this browser and are not sent to TIKE FOOTWEAR for fulfilment. No online payment gateway or UPI payment is enabled in the storefront. A legacy payment API remains in the project, but the React checkout does not call it; do not configure or use a payment gateway until the business confirms the payment requirements.

Run `npm run dev` to start Vite. The legacy payment server is kept separately and is not started by this command or called by the React checkout.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
