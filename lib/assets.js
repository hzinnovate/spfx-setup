'use strict';

var crypto = require('crypto');

function createIds() {
  return {
    feature: uuid(),
    contentType: '0x0100' + uuid().replace(/-/g, '').toUpperCase(),
    welcome: uuid(),
    siteUrl: uuid(),
    localhostUrl: uuid(),
    serveCommand: uuid()
  };
}

function uuid() {
  var bytes = crypto.randomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  var hex = bytes.toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20)
  ].join('-');
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildElementsXml(model) {
  var ids = model.ids;
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<Elements xmlns="http://schemas.microsoft.com/sharepoint/">',
    field(ids.welcome, 'WelcomeText', 'Welcome text', 'Note'),
    field(ids.siteUrl, 'SiteUrl', 'Site URL', 'Text'),
    field(ids.localhostUrl, 'LocalhostUrl', 'Localhost URL', 'Text'),
    field(ids.serveCommand, 'ServeCommand', 'Serve command', 'Text'),
    '    <ContentType ID="' + ids.contentType + '"',
    '            Name="Config Item"',
    '            Group="Config"',
    '            Description="Welcome text and URLs for this solution">',
    '        <FieldRefs>',
    '            <FieldRef ID="{' + ids.welcome + '}" />',
    '            <FieldRef ID="{' + ids.siteUrl + '}" />',
    '            <FieldRef ID="{' + ids.localhostUrl + '}" />',
    '            <FieldRef ID="{' + ids.serveCommand + '}" />',
    '        </FieldRefs>',
    '    </ContentType>',
    '    <ListInstance',
    '            CustomSchema="schema.xml"',
    '            FeatureId="00bfea71-de22-43b2-a848-c05709900100"',
    '            Title="Config"',
    '            Description="' + escapeXml(model.listDescription) + '"',
    '            TemplateType="100"',
    '            OnQuickLaunch="TRUE"',
    '            Url="Lists/Config">',
    '        <Data>',
    '            <Rows>',
    '                <Row>',
    '                    <Field Name="Title">Welcome</Field>',
    '                    <Field Name="WelcomeText">' + escapeXml(model.welcomeText) + '</Field>',
    '                    <Field Name="SiteUrl">' + escapeXml(model.siteUrl) + '</Field>',
    '                    <Field Name="LocalhostUrl">' + escapeXml(model.localhostUrl) + '</Field>',
    '                    <Field Name="ServeCommand">' + escapeXml(model.serveCommand) + '</Field>',
    '                </Row>',
    '            </Rows>',
    '        </Data>',
    '    </ListInstance>',
    '</Elements>',
    ''
  ].join('\n');
}

function field(id, name, displayName, type) {
  return [
    '    <Field ID="{' + id + '}"',
    '            Name="' + name + '"',
    '            StaticName="' + name + '"',
    '            DisplayName="' + displayName + '"',
    '            Type="' + type + '"',
    '            Required="FALSE"',
    '            Group="Config" />'
  ].join('\n');
}

function buildSchemaXml(model) {
  return [
    '<List xmlns:ows="Microsoft SharePoint" Title="Config" EnableContentTypes="TRUE" FolderCreation="FALSE" Direction="$Resources:Direction;" Url="Lists/Config" BaseType="0" xmlns="http://schemas.microsoft.com/sharepoint/">',
    '  <MetaData>',
    '    <ContentTypes>',
    '      <ContentTypeRef ID="' + model.ids.contentType + '" />',
    '    </ContentTypes>',
    '    <Fields></Fields>',
    '    <Views>',
    '      <View BaseViewID="1" Type="HTML" WebPartZoneID="Main" DisplayName="All Items" DefaultView="TRUE" MobileView="TRUE" MobileDefaultView="TRUE" SetupPath="pages\\viewpage.aspx" ImageUrl="/_layouts/images/generic.png" Url="AllItems.aspx">',
    '        <XslLink Default="TRUE">main.xsl</XslLink>',
    '        <JSLink>clienttemplates.js</JSLink>',
    '        <RowLimit Paged="TRUE">30</RowLimit>',
    '        <Toolbar Type="Standard" />',
    '        <ViewFields>',
    '          <FieldRef Name="LinkTitle"></FieldRef>',
    '          <FieldRef Name="WelcomeText"></FieldRef>',
    '          <FieldRef Name="SiteUrl"></FieldRef>',
    '          <FieldRef Name="LocalhostUrl"></FieldRef>',
    '          <FieldRef Name="ServeCommand"></FieldRef>',
    '        </ViewFields>',
    '        <Query>',
    '          <OrderBy>',
    '            <FieldRef Name="ID" />',
    '          </OrderBy>',
    '        </Query>',
    '      </View>',
    '    </Views>',
    '    <Forms>',
    '      <Form Type="DisplayForm" Url="DispForm.aspx" SetupPath="pages\\form.aspx" WebPartZoneID="Main" />',
    '      <Form Type="EditForm" Url="EditForm.aspx" SetupPath="pages\\form.aspx" WebPartZoneID="Main" />',
    '      <Form Type="NewForm" Url="NewForm.aspx" SetupPath="pages\\form.aspx" WebPartZoneID="Main" />',
    '    </Forms>',
    '  </MetaData>',
    '</List>',
    ''
  ].join('\n');
}

function patchPackageSolution(pkg, featureId) {
  if (!pkg.solution) pkg.solution = {};
  pkg.solution.skipFeatureDeployment = false;
  var features = pkg.solution.features || [];
  if (!features.length) {
    features.push({
      title: 'Config list',
      description: 'Creates the Config list used by the web part',
      id: featureId,
      version: '1.0.0.0',
      assets: {
        elementManifests: ['elements.xml'],
        elementFiles: ['schema.xml']
      }
    });
  } else {
    var feature = features[0];
    feature.assets = feature.assets || {};
    feature.assets.elementManifests = addUnique(feature.assets.elementManifests, 'elements.xml');
    feature.assets.elementFiles = addUnique(feature.assets.elementFiles, 'schema.xml');
  }
  pkg.solution.features = features;
  return pkg;
}

function addUnique(list, value) {
  var next = list ? list.slice() : [];
  if (next.indexOf(value) === -1) next.push(value);
  return next;
}

module.exports = {
  createIds: createIds,
  escapeXml: escapeXml,
  buildElementsXml: buildElementsXml,
  buildSchemaXml: buildSchemaXml,
  patchPackageSolution: patchPackageSolution
};
