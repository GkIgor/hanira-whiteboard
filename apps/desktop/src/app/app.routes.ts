import { Routes } from "@angular/router";

export const routes: Routes = [
  {
    path: "dev/design-lab",
    loadComponent: () =>
      import("./features/design-lab/design-lab.component").then(
        (module) => module.DesignLabComponent,
      ),
  },
];
