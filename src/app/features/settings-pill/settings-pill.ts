import { TitleCasePipe } from '@angular/common'
import { Component, inject } from '@angular/core'
import { SettingsIcon } from '@icons/settings-icon'
import { ModalDialog } from '@shared/modal-dialog'
import { Pill } from '@shared/pill'
import { Settings, THEMES } from '@shared/settings'

/** Opens the settings dialog. */
@Component({
   imports: [ModalDialog, Pill, SettingsIcon, TitleCasePipe],
   selector: 'app-settings-pill',
   templateUrl: './settings-pill.html',
   styleUrl: './settings-pill.css',
})
export class SettingsPill {
   protected readonly settings = inject(Settings)
   protected readonly themes = THEMES
}
