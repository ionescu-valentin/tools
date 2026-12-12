import { Component } from '@angular/core';
import { AppCard } from '../shared/app-card/app-card';

@Component({
  imports: [AppCard],
  selector: 'app-hub',
  templateUrl: './hub.html',
  styleUrl: './hub.scss',
})
export class Hub {}
