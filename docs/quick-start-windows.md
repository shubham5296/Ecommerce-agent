# Run ShopQA on Windows

This guide covers where to enter commands, how to start a validation, and how to restart ShopQA after closing it.

## 1. Open the project in VS Code

1. Start VS Code.
2. Select **File > Open Folder...**
3. Open `C:\Users\shubh\Desktop\Ecommerce-agent`.
4. If VS Code asks whether you trust the folder, trust it only if you recognize this project and its files.

## 2. Open the right place for commands

In VS Code, select **Terminal > New Terminal** (or press **Ctrl+Shift+`**). A terminal panel opens at the bottom of the window.

Use the **PowerShell terminal inside VS Code** for the commands below. On this Windows setup, use `npm.cmd` rather than `npm` to avoid PowerShell's script-execution-policy error.

Check that the terminal is at the project folder. Its prompt should end with `Ecommerce-agent`. If it does not, enter:

```powershell
cd C:\Users\shubh\Desktop\Ecommerce-agent
```

## 3. Install packages (first time only)

In that terminal, run:

```powershell
npm.cmd install
```

Wait until it finishes. You normally do not need to repeat this after restarting the project. Run it again only if dependencies have been removed or `package.json` changed.

## 4. Start the dashboard

In the same terminal, run:

```powershell
npm.cmd run dev
```

Keep this terminal open while you use the dashboard. Wait for Vite to print a local address, normally `http://127.0.0.1:5173/`, then Ctrl+click the address in the terminal or paste it into your browser.

The dashboard initially says **No runs yet**. It displays reports after the agent saves real results; it does not make up sample test runs.

## 5. Start a storefront validation

1. Keep the project open in VS Code.
2. Open Copilot Chat.
3. Set the chat target/harness to **Copilot** if VS Code asks.
4. In the agent picker, choose **E-commerce Shopping Validator**. The project agent is in `.github/agents/`.
5. If VS Code asks to start or trust the `playwright` MCP server, review the workspace configuration in `.mcp.json`. It runs the exact Playwright MCP package version pinned in `package-lock.json`, not a moving `latest` release. The MCP server is separate from the dashboard terminal and may be started by VS Code when the agent first needs it.
6. Send a message such as `Start a storefront validation`.
7. Answer the agent's prompts one at a time:
   - Full storefront URL, including `https://`.
   - Exact product or category to search for.
   - Whole-number quantity of at least 1.
   - An Indian six-digit delivery PIN only if you want delivery checking.
8. Review the categories and product details the agent actually finds. Confirm its product selection. If more than one product matches, select one yourself.
9. The agent adds one unit first. Inspect the observed product, variant, price, quantity, and stock, then confirm the requested quantity or provide a different one.
10. Review the cart and report. The agent stops at cart validation. Do not ask it to place an order or submit payment.

When a run is saved, the dashboard refreshes its run list automatically. Select the run to inspect its checks, product/cart fields, evidence, and errors. Reports belong in `reports\runs\<run-id>\`; earlier runs should remain in their own folders.

## 6. Stop and restart

**To stop the dashboard:** click its VS Code terminal panel and press **Ctrl+C**. This stops the local web server; it does not delete the reports.

**To close everything:** after stopping the dashboard, close VS Code/browser windows as usual. Do not delete the `reports` folder if you want to keep your history.

**To start again later:**

1. Open VS Code.
2. Select **File > Open Folder...** and reopen `C:\Users\shubh\Desktop\Ecommerce-agent`.
3. Select **Terminal > New Terminal**.
4. If needed, enter `cd C:\Users\shubh\Desktop\Ecommerce-agent`.
5. Start the dashboard with `npm.cmd run dev`.
6. Open the local address it prints.
7. To run the validator, select **E-commerce Shopping Validator** in Copilot Chat again. If the Playwright MCP server is stopped, VS Code may ask to start it again.

Only run `npm.cmd install` again if the dependencies are missing or changed. Restarting the dashboard does not rerun or resume an old storefront session; start a new agent chat/run when you want a fresh validation.

## Optional: production build

For a single production-style server instead of the Vite development server:

```powershell
npm.cmd run build
npm.cmd start
```

Open `http://127.0.0.1:4174`. Press **Ctrl+C** in that terminal to stop it. Run `npm.cmd run build` again after changing the app.

## If something does not work

- **`npm` is blocked by PowerShell:** use `npm.cmd` exactly as shown.
- **Dashboard address does not open:** make sure `npm.cmd run dev` is still running and use the exact local address printed by Vite.
- **No agent in the picker:** confirm VS Code has this project folder open, Copilot Chat is enabled, and the file `.github\agents\ecommerce-shopping-validator.agent.md` exists. Reopen the agent picker or reload the VS Code window.
- **Playwright tools are unavailable:** open VS Code's MCP server controls and start/restart the project `playwright` server. Do not substitute a different browser or claim that a test ran without MCP evidence.
- **No report appears:** check that a real `report.json` was saved inside `reports\runs\<run-id>\`. The agent instructions call out cases where its environment cannot persist screenshots/reports.
- **Build or type error:** run `npm.cmd run build` in the project terminal and use the exact error text to troubleshoot.

## Safety note

The validator interacts with the exact storefront URL you provide. Use a storefront you are authorized to test. It is designed to stop before checkout/payment and must not bypass authentication, CAPTCHA, or other access controls.
