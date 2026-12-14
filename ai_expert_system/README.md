# NineCafe Rule-Based Expert System (`ai_expert_system/`)

A **100% C# (`.NET 10`) Classical Symbolic AI Expert System**—with **zero Machine Learning, zero neural network training, and zero external cloud AI APIs**.

## Core Components

1. **Knowledge Base ([Knowledge/RuleStore.cs](Knowledge/RuleStore.cs)):**
   - Stores editable `IF-THEN` rules (`R01`–`R10` defaults for NineCafe seasonal demand, coffee bean restocking, cash drawer risk, customer debt risk, and operating margins) in `data/rules.json`.
2. **MYCIN Certainty Factor Calculus ([Engine/CertaintyFactorMath.cs](Engine/CertaintyFactorMath.cs)):**
   - Premise conjunction (`All` / AND): $\text{CF}_{\text{premise}} = \min(\text{CF}_1, \dots, \text{CF}_n)$
   - Premise disjunction (`Any` / OR): $\text{CF}_{\text{premise}} = \max(\text{CF}_1, \dots, \text{CF}_n)$
   - Rule propagation (when $\text{CF}_{\text{premise}} > \text{threshold}$, default `0.2`): $\text{CF}_{\text{derived}} = \text{CF}_{\text{rule}} \times \text{CF}_{\text{premise}}$
   - Parallel evidence combination:
     - Both $\ge 0$: $\text{CF}_1 + \text{CF}_2(1 - \text{CF}_1)$
     - Both $< 0$: $\text{CF}_1 + \text{CF}_2(1 + \text{CF}_1)$
     - Opposite signs: $\frac{\text{CF}_1 + \text{CF}_2}{1 - \min(|\text{CF}_1|, |\text{CF}_2|)}$
3. **Inference Engines:**
   - **Forward Chaining ([Engine/ForwardChainingEngine.cs](Engine/ForwardChainingEngine.cs)):** Data-driven reasoning from Working Memory facts until fixed point.
   - **Backward Chaining ([Engine/BackwardChainingEngine.cs](Engine/BackwardChainingEngine.cs)):** Goal-driven recursive proof search with cycle detection and missing-fact reporting.
4. **Fact Extraction ([Services/CafeFactExtractor.cs](Services/CafeFactExtractor.cs)):**
   - Imports facts from live `NineCafeApi` / SQL Server (`POST /expert-api/facts/import-live`), uploaded `.csv` / `.xlsx` (`ClosedXML`), or manual UI input.
5. **Management UI ([Frontend/src/views/ExpertSystemView.jsx](../Frontend/src/views/ExpertSystemView.jsx)):**
   - Accessible at `/expert-system` (**Expert AI** in the sidebar) to insert/edit Facts & CFs, create/edit/toggle/delete Rules & RuleCFs, and inspect step-by-step Forward & Backward Chaining traces.

## Running in Codespaces (`.devcontainer`) & CLI

```bash
# Start NineCafeApi (:5256), C# Expert System (:8000), and Frontend (:5173)
./dev.sh
```

Or run CLI modes directly:
```bash
dotnet run --project ai_expert_system -- forward
dotnet run --project ai_expert_system -- backward --goal Action.RestockBeans
dotnet run --project ai_expert_system -- serve --urls http://0.0.0.0:8000
```

## Telegram Bot Setup & Commands

1. Create a bot with `@BotFather` on Telegram and copy your Bot Token.
2. Either set `TELEGRAM_BOT_TOKEN="your-token"` before running `./dev.sh` **or** open `/expert-system` → **4. Telegram Bot** and save your token there (uses long-polling, so it works inside Codespaces without webhooks).
3. Send `/start` to your bot to view your `Chat ID` and commands:
   - `/start`, `/help` — Show chat ID & command list
   - `/status` — Show engine, rule, and fact counts
   - `/facts`, `/setfact <Key> <Value> [CF]`, `/resetfacts` — Inspect/update Working Memory
   - `/rules`, `/addrule <Name> | <Key Op Val => OutKey=OutVal> | <CF> | [Rec]` — Inspect/create rules
   - `/forward [threshold]` — Run Forward Chaining with MYCIN CF
   - `/backward <GoalKey> [ExpectedValue]` — Prove a goal with Backward Chaining
   - `/report` — Generate daily cafe advisory report
