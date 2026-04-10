try {
  var aiOutput = $json.output;

  if (!aiOutput) {
    return { json: { formatted_email: '', ai_response: '', email_from: '', subject: '', query_text: '', has_image: false } };
  }

  var body = String(aiOutput);

  // Convert **bold** markdown to <strong>
  body = body.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  // Split on double newlines
  var sections = body.split(/\n[\s]*\n/);
  var htmlBody = '';

  for (var i = 0; i < sections.length; i++) {
    var sec = sections[i].trim();
    if (!sec) continue;

    if (/^[\-\*]\s/.test(sec)) {
      var items = sec.split('\n');
      htmlBody += '<ul style="margin:8px 0 14px 24px;padding:0;">';
      for (var j = 0; j < items.length; j++) {
        var li = items[j].replace(/^[\-\*]\s*/, '').trim();
        if (li) htmlBody += '<li style="margin:5px 0;line-height:1.6;">' + li + '</li>';
      }
      htmlBody += '</ul>';
    } else {
      var lines = sec.split('\n');
      var firstLine = lines[0].trim();
      if (lines.length > 1 && firstLine.length > 0 && firstLine.length < 80 && !/[.!?,;]$/.test(firstLine)) {
        htmlBody += '<p style="margin:18px 0 5px;font-weight:bold;font-size:15px;color:#1a1a1a;">' + firstLine + '</p>';
        var rest = lines.slice(1).join('<br>');
        if (rest.trim()) htmlBody += '<p style="margin:0 0 10px;">' + rest + '</p>';
      } else {
        htmlBody += '<p style="margin:10px 0;">' + sec.replace(/\n/g, '<br>') + '</p>';
      }
    }
  }

  var email = '';
  email += '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#222;width:100%;">';
  email += '<p style="margin:0 0 16px;">Dear Customer,</p>';
  email += '<p style="margin:0 0 16px;">Thank you for contacting NSP Cases. We are pleased to assist you.</p>';
  email += '<hr style="border:none;border-top:1px solid #e0e0e0;margin:20px 0;">';
  email += htmlBody;
  email += '<hr style="border:none;border-top:1px solid #e0e0e0;margin:20px 0;">';
  email += '<p style="margin:16px 0 0;">Kind regards,<br><strong>Yadav</strong><br>NSP Cases - Customer Support</p>';
  email += '</div>';

  // Extract email metadata for storage
  // Try image path first, fall back to text-only path
  var emailFrom = '';
  var emailSubject = '';
  var queryText = '';
  var hasImage = false;
  

  try {
    var imgData = $('Combine Email and Image Analysis').first().json;
    emailFrom = imgData.from || '';
    emailFrom = emailFrom.replace(/^"([^"]+)"\s*(<[^>]+>)$/, "$1 $2");
    emailSubject = imgData.subject || '';
    queryText = imgData.emailText || '';
    hasImage = true;
    
  } catch(e) {
    try {
      var txtData = $('Prepare Text-Only Query').first().json;
      emailFrom = txtData.from || '';
      emailFrom = emailFrom.replace(/^"([^"]+)"\s*(<[^>]+>)$/, "$1 $2");
      emailSubject = txtData.subject || '';
      queryText = txtData.emailText || '';
    } catch(e2) {}
  }

  return {
    json: {
      formatted_email: email,
      ai_response: String(aiOutput),
      email_from: emailFrom,
      subject: emailSubject,
      query_text: queryText,
      has_image: hasImage,
  
    }
  };

} catch (err) {
  return { json: { formatted_email: '', ai_response: String(err), email_from: '', subject: '', query_text: '', has_image: false } };
}

