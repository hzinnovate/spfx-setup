__IMPORTS__
import { SPHttpClient, SPHttpClientResponse } from '@microsoft/sp-http';

export interface I__CLASS__Props {
  description: string;
}

export interface IConfigItem {
  Title: string;
  WelcomeText: string;
  SiteUrl: string;
  LocalhostUrl: string;
  ServeCommand: string;
}

interface IDictionary {
  [key: string]: string | number | boolean | IDictionary;
}

const DEFAULT_WELCOME = __WELCOME_JSON__;
const DEFAULT_SITE_URL = __SITE_JSON__;
const DEFAULT_LOCALHOST = __LOCALHOST_JSON__;
const DEFAULT_SERVE = __SERVE_JSON__;
const LIST_TITLE = 'Config';

export default class __CLASS__ extends BaseClientSideWebPart<I__CLASS__Props> {
  private _status = 'Loading the Config list...';
  private _item: IConfigItem | null = null;

  public onInit(): Promise<void> {
    const ready = super.onInit();
    if (!ready || !ready.then) {
      return this._loadConfig();
    }
    return ready.then(() => this._loadConfig());
  }

  public render(): void {
    if (!this._item) {
      this.domElement.innerHTML = this._card(DEFAULT_WELCOME, this._status, true);
      return;
    }
    this.domElement.innerHTML = this._card(this._item.WelcomeText || DEFAULT_WELCOME, '', false);
  }

  protected get dataVersion(): Version {
    return Version.parse('1.0');
  }

  protected getPropertyPaneConfiguration(): IPropertyPaneConfiguration {
    return {
      pages: [
        {
          header: { description: 'The text on the page comes from the Config list.' },
          groups: [
            {
              groupName: 'Config',
              groupFields: [
                PropertyPaneTextField('description', {
                  label: 'Property pane note',
                  description: 'Edit the Config list in SharePoint to change the welcome text.'
                })
              ]
            }
          ]
        }
      ]
    };
  }

  private _loadConfig(): Promise<void> {
    return this._loadConfigInner().catch((error: Error) => {
      this._item = null;
      this._status = 'Config list is not on this site yet. Install the app on the site, or open the page with permission to create lists. ' +
        (error && error.message ? error.message : '');
      this.render();
    });
  }

  private async _loadConfigInner(): Promise<void> {
    const entityType = await this._ensureList();
    await this._ensureFields();
    const items = await this._readItems();
    if (!items.length) {
      await this._createItem(entityType);
      const created = await this._readItems();
      this._item = created.length ? created[0] : this._defaultItem();
    } else {
      this._item = items[0];
    }
    this.render();
  }

  private async _ensureList(): Promise<string> {
    const existing = await this._get(this._listEndpoint() + '?$select=ListItemEntityTypeFullName');
    if (existing.ok) {
      const body = await this._json(existing);
      return this._entityType(body) || 'SP.Data.ConfigListItem';
    }
    const created = await this._post(this._webUrl() + '/_api/web/lists', {
      __metadata: { type: 'SP.List' },
      AllowContentTypes: true,
      BaseTemplate: 100,
      ContentTypesEnabled: true,
      Description: __PROJECT_JSON__,
      Title: LIST_TITLE
    });
    if (!created.ok) {
      throw new Error(await this._readError(created));
    }
    const reread = await this._get(this._listEndpoint() + '?$select=ListItemEntityTypeFullName');
    if (!reread.ok) {
      throw new Error(await this._readError(reread));
    }
    const body = await this._json(reread);
    return this._entityType(body) || 'SP.Data.ConfigListItem';
  }

  private async _ensureFields(): Promise<void> {
    const fields = [
      { name: 'WelcomeText', xml: "<Field Type='Note' DisplayName='Welcome text' Name='WelcomeText' StaticName='WelcomeText' RichText='FALSE' />" },
      { name: 'SiteUrl', xml: "<Field Type='Text' DisplayName='Site URL' Name='SiteUrl' StaticName='SiteUrl' />" },
      { name: 'LocalhostUrl', xml: "<Field Type='Text' DisplayName='Localhost URL' Name='LocalhostUrl' StaticName='LocalhostUrl' />" },
      { name: 'ServeCommand', xml: "<Field Type='Text' DisplayName='Serve command' Name='ServeCommand' StaticName='ServeCommand' />" }
    ];
    for (let index = 0; index < fields.length; index++) {
      const field = fields[index];
      const probe = await this._get(this._listEndpoint() + "/fields?$filter=InternalName eq '" + field.name + "'&$select=InternalName");
      if (!probe.ok) {
        throw new Error(await this._readError(probe));
      }
      const body = await this._json(probe);
      if (this._resultCount(body) > 0) continue;
      const added = await this._post(this._listEndpoint() + '/fields/createfieldasxml', {
        parameters: {
          __metadata: { type: 'SP.XmlSchemaFieldCreationInformation' },
          Options: 8,
          SchemaXml: field.xml
        }
      });
      if (!added.ok) {
        throw new Error(await this._readError(added));
      }
    }
  }

  private async _readItems(): Promise<IConfigItem[]> {
    const response = await this._get(
      this._listEndpoint() + "/items?$select=Title,WelcomeText,SiteUrl,LocalhostUrl,ServeCommand,ID&$orderby=ID asc&$top=1"
    );
    if (!response.ok) {
      throw new Error(await this._readError(response));
    }
    const body = await this._json(response);
    return this._rows(body).map((row) => ({
      Title: this._text(row.Title),
      WelcomeText: this._text(row.WelcomeText),
      SiteUrl: this._text(row.SiteUrl),
      LocalhostUrl: this._text(row.LocalhostUrl) || DEFAULT_LOCALHOST,
      ServeCommand: this._text(row.ServeCommand) || DEFAULT_SERVE
    }));
  }

  private async _createItem(entityType: string): Promise<void> {
    const item = this._defaultItem();
    const response = await this._post(this._listEndpoint() + '/items', {
      __metadata: { type: entityType },
      Title: item.Title,
      WelcomeText: item.WelcomeText,
      SiteUrl: item.SiteUrl,
      LocalhostUrl: item.LocalhostUrl,
      ServeCommand: item.ServeCommand
    });
    if (!response.ok) {
      throw new Error(await this._readError(response));
    }
  }

  private _defaultItem(): IConfigItem {
    return {
      Title: 'Welcome',
      WelcomeText: DEFAULT_WELCOME,
      SiteUrl: DEFAULT_SITE_URL,
      LocalhostUrl: DEFAULT_LOCALHOST,
      ServeCommand: DEFAULT_SERVE
    };
  }

  private _card(welcome: string, note: string, preview: boolean): string {
    const item = this._item || this._defaultItem();
    const rows = [
      ['Site URL', item.SiteUrl],
      ['Localhost', item.LocalhostUrl || DEFAULT_LOCALHOST],
      ['Serve command', item.ServeCommand || DEFAULT_SERVE]
    ];
    let details = '';
    for (let index = 0; index < rows.length; index++) {
      details += '<div style="display:flex;gap:12px;margin-top:8px;">' +
        '<div style="width:140px;color:#605e5c;">' + this._escape(rows[index][0]) + '</div>' +
        '<div style="color:#323130;word-break:break-word;">' + this._escape(rows[index][1]) + '</div>' +
        '</div>';
    }
    const noteHtml = note
      ? '<p style="margin:16px 0 0;color:#605e5c;font-size:14px;line-height:1.45;">' + this._escape(note) + '</p>'
      : '';
    const previewHtml = preview
      ? '<p style="margin:8px 0 0;color:#8a8886;font-size:12px;">Preview until the Config list is available on this site.</p>'
      : '';
    return '<section style="font-family:Segoe UI,Helvetica Neue,sans-serif;padding:8px 4px;color:#323130;">' +
      '<div style="border:1px solid #edebe9;border-left:4px solid #0b6a4a;padding:20px 22px;background:#fff;">' +
      '<div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#0b6a4a;">Config</div>' +
      '<h2 style="margin:8px 0 0;font-size:28px;font-weight:600;line-height:1.25;">' + this._escape(welcome) + '</h2>' +
      details + noteHtml + previewHtml +
      '</div></section>';
  }

  private _get(url: string): Promise<SPHttpClientResponse> {
    return this.context.spHttpClient.get(url, SPHttpClient.configurations.v1, { headers: this._headers() });
  }

  private _post(url: string, body: IDictionary): Promise<SPHttpClientResponse> {
    return this.context.spHttpClient.post(url, SPHttpClient.configurations.v1, {
      headers: this._headers(),
      body: JSON.stringify(body)
    });
  }

  private _headers(): { [key: string]: string } {
    return {
      Accept: 'application/json;odata=verbose',
      'Content-Type': 'application/json;odata=verbose',
      'odata-version': ''
    };
  }

  private _webUrl(): string {
    return this.context.pageContext.web.absoluteUrl;
  }

  private _listEndpoint(): string {
    return this._webUrl() + "/_api/web/lists/getbytitle('" + LIST_TITLE + "')";
  }

  private _rows(body: IVerboseBody): IFieldBag[] {
    if (body && body.d && body.d.results) return body.d.results;
    return [];
  }

  private _resultCount(body: IVerboseBody): number {
    return this._rows(body).length;
  }

  private _entityType(body: IVerboseBody): string {
    if (body && body.d && body.d.ListItemEntityTypeFullName) return body.d.ListItemEntityTypeFullName;
    return '';
  }

  private _text(value: string | undefined): string {
    return value ? String(value) : '';
  }

  private async _json(response: SPHttpClientResponse): Promise<IVerboseBody> {
    const body = await response.json() as IVerboseBody & { 'odata.error'?: { message?: { value?: string } } };
    if (body && body['odata.error']) {
      body.odataError = body['odata.error'];
    }
    return body;
  }

  private async _readError(response: SPHttpClientResponse): Promise<string> {
    try {
      const body = await this._json(response);
      if (body.error && body.error.message && body.error.message.value) {
        return body.error.message.value;
      }
      if (body.odataError && body.odataError.message && body.odataError.message.value) {
        return body.odataError.message.value;
      }
    } catch (readError) {
      return response.status + ' ' + response.statusText + ' ' + String(readError);
    }
    return response.status + ' ' + response.statusText;
  }

  private _escape(value: string): string {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

interface IFieldBag {
  Title?: string;
  WelcomeText?: string;
  SiteUrl?: string;
  LocalhostUrl?: string;
  ServeCommand?: string;
}

interface IVerboseBody {
  d?: {
    results?: IFieldBag[];
    ListItemEntityTypeFullName?: string;
  };
  error?: { message?: { value?: string } };
  odataError?: { message?: { value?: string } };
}
