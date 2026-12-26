import { TitleCasePipe } from '@angular/common'
import { Component, inject } from '@angular/core'
import { ModalDialog } from '../../shared/modal-dialog'
import { Settings, THEMES } from '../../shared/settings'

/** Opens the settings dialog. */
@Component({
   imports: [ModalDialog, TitleCasePipe],
   selector: 'app-settings-pill',
   templateUrl: './settings-pill.html',
   styleUrls: ['../../shared/pill-dialog.css', './settings-pill.css'],
})
export class SettingsPill {
   protected readonly settings = inject(Settings)
   protected readonly themes = THEMES
}
