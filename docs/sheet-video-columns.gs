/**
 * Adds the video-guide columns to the Map_Pins tab. Safe to run more than once.
 * Sheet > Extensions > Apps Script > paste > save > choose "addVideoColumns" > Run
 */
function addVideoColumns() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Map_Pins');
  if (!sheet) throw new Error('Map_Pins 탭을 찾을 수 없습니다');
  var wanted = ['video_url', 'channel_name', 'channel_url', 'verified', 'slug', 'updated'];
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var added = [];
  for (var i = 0; i < wanted.length; i++) {
    if (header.indexOf(wanted[i]) === -1) {
      var col = sheet.getLastColumn() + 1;
      sheet.getRange(1, col).setValue(wanted[i]);
      added.push(wanted[i]);
    }
  }
  SpreadsheetApp.getUi().alert(added.length ? '추가된 열: ' + added.join(', ') : '이미 모든 열이 있습니다');
}
