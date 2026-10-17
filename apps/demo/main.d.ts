import '../../packages/web/src/index.js';
import '../../packages/web/src/styles/tokens.css';
import '../../packages/web/src/styles/adaptive.css';
import '../../packages/web/src/styles/components.css';
export interface DocShowcase {
    key: string;
    filename: string;
    title: string;
    description: string;
    source: string;
    getInitialState: () => Record<string, unknown>;
    computeState?: (state: Record<string, unknown>) => Record<string, unknown>;
}
//# sourceMappingURL=main.d.ts.map