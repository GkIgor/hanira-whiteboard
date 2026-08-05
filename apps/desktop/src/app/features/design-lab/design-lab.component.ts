import { ChangeDetectionStrategy, Component } from "@angular/core";

@Component({
  selector: "app-design-lab",
  templateUrl: "./design-lab.component.html",
  styleUrl: "./design-lab.component.css",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DesignLabComponent {}
