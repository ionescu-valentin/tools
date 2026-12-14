import { Component, inject } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import { AppCard } from '../shared/app-card/app-card';

@Component({
  imports: [AppCard],
  selector: 'app-hub',
  templateUrl: './hub.html',
  styleUrl: './hub.scss',
})
export class Hub {
  readonly i18n = inject(I18nService);
}
