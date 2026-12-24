$(document).ready(function() {
    $("#footerPopup.footerPopup").removeClass('footerPopupOn');

    var str = $("h1").text();
    var newHtml='';
    var docHeight=$(document).height();
	
    head_Name();

    var timeoutId = setTimeout(function() {
        show_popup();
    }, 35000);

    $('.open_pop_zoom').click(function() {
        clearTimeout(timeoutId);
    });

    scrollPopUp();

    function scrollPopUp() {
        setTimeout( function() {
            show_popup();
        }, 30000); // 12 seconds delay

        if ($("body").height() <= ($(window).height() + $(window).scrollTop())) {
            if (!$('#footerPopup ').hasClass("main-on")) {
                $("#footerPopup.footerPopup").addClass('ftrPupHide');
            }
        } else {
            $("#footerPopup.footerPopup").removeClass('ftrPupHide');
        }

        $('.footerPopupStyle .footerPopup-close').hover(function() {
        	$('.footerPopupToolTip').show();
        }, function() {
            $('.footerPopupToolTip').hide();
        });


		$('#footerPopup .footerPopup-close').on('click', function(e) {
            $('body').toggleClass("click-on-min-btn");
            $('#footerPopup').toggleClass("main-on");
            $('#footerPopup').removeClass("trasit-on");

            if ($('#footerPopup ').hasClass("main-on")) {
                head_Name();
            } else {
                $(".footerPopup .footerPopupHeading").html('Submit Your<span> Requirement </span>');
            }

            e.preventDefault();
		});
    }

    function show_popup() {
        if(($("#cwsSmsPup").length && document.getElementById("cwsSmsPup").style.display=="block") ||($(".nicemodal-overlay").length)){
        } else {
        	$("#footerPopup.footerPopup").addClass('footerPopupOn');
            getcontactsync();
        }
    }

	function head_Name() {
        $(".footerPopup .footerPopupHeading").css('font-size',function() {
            var $numWords = $('h1').text().length; // get length of text for current p element
            if (($numWords > 50)) {
        	   return "22px";
            }
        });

        if ($('a').hasClass('open_pop_zoom open_form1')) {
            if($("h1").length !== 0) {
            	$(".footerPopup .footerPopupHeading").html('Looking for <span>' + str + '</span>?');
            } else {
                $(".footerPopup .footerPopupHeading").html('Tell us what you are <span> looking </span> for?');
            }
        } else {
			$(".footerPopup .footerPopupHeading").html('Tell us what you are <span> looking </span> for?');
		}
	}
});

var ftr_customElementNamesHash = new im_elementHash("S_name","S_name","S_lname","S_lname","S_cmobile","S_cmobile","S_phone_country_code","S_phone_country_code","S_organization","S_organization","country","country","salute","S_salute","S_mobile","S_mobile","fullname","fullname","S_email","S_email");

function getcontactsync() {
	changeflag=1;

    if( (cookie = im_readCookie("iploc")) > "") {
        if(im_getparamVal(cookie, "gcode") =='91' || im_getparamVal(cookie, "gcode") =='+91' ) {
            document.getElementById("mobile-number_footer").style.display = 'block';
            document.getElementById('email_field_display').style.display = "none";
            document.getElementById('email_field_display').innerHTML = '<input onfocus="check_Email_focus_footerprd(this);" onblur="getFremailft();" placeholder="Enter your email:" tabindex="30" name="S_email" id="S_email_footerprd" class="footerPopupEmail " type="text" autocomplete="off"><span style="display: none;" class="error_notification_footerprd" id="e1_f"></span><div class="clr_p"></div>';
            document.getElementById("change_email").innerHTML = '<input type="text" placeholder="Enter Your Mobile:" class=" footerPopupPhone_india" id="S_mobile_footerprd" name="S_mobile" tabindex="29" onblur="check_Mobile_footerprd();" onfocus="javascript:check_Mobile_focus_footerprd(this);" autocomplete="off">';
            document.getElementById("change_email_err").innerHTML = '<span id="m1_f" class="error_notification_footerprd" style="display:none"></span>';

            $("#footerPopup").removeClass("new-ftr-enq");

            jQuery(".error_notification_footerprd").css("display","none");
        } else {
            document.getElementById("mobile-number_footer").style.display='none';

            // if(im_getparamVal(cookie, "mb1") !='') {
            //     eval("document.footerprd_dataform.S_mobile").value = im_getparamVal(cookie, "mb1");
            // }

            document.getElementById('email_field_display').style.display="block";
            document.getElementById('email_field_display').innerHTML='<input type="text" autocomplete="off"  class="footerPopupPhone " value="+91" tabindex="" name="" id="footerPopupPhone_ftr" readonly="" placeholder="+91" ><input type="text" placeholder="Enter Your Mobile:" class="frn_cntry_code" id="S_mobile_footerprd" name="S_mobile" tabindex="33" onblur="check_Mobile_footerprd();" onfocus="javascript:check_Mobile_focus_footerprd(this);" autocomplete="off"><span id="m1_f" class="error_notification_footerprd" style="display:none"></span><div class="clr_p"></div>';
            document.getElementById("change_email").innerHTML=' <input onfocus="check_Email_focus_footerprd(this);" onblur="getFremailft();" placeholder="Enter your email:" tabindex="30" name="S_email" id="S_email_footerprd" class="footerPopupEmail " type="text" autocomplete="off">';
            document.getElementById("change_email_err").innerHTML='<span style="display: none;" class="error_notification_footerprd" id="e1_f"></span>';
            
            $("#footerPopup").addClass("new-ftr-enq");
            
            document.getElementById("footerPopupPhone_ftr").value=document.getElementById("mobile-number_footer").value;
        }

        im_getCookieValues1('footerprd_dataform',ftr_customElementNamesHash);
    } else {
        jQuery.get("cgi/get_head.html", function(result) {
            var result=result.country;

            if(result[0].value) {
                if(result[0].data.isd != "91" ) {
                    document.getElementById('email_field_display').style.display = "block";
                    document.getElementById("mobile-number_footer").style.display = 'none';
                    document.getElementById('email_field_display').innerHTML = '<input type="text" autocomplete="off"  class="footerPopupPhone " value="+91" tabindex="" name="" id="footerPopupPhone_ftr" readonly="" placeholder="+91" ><input type="text" placeholder="Enter Your Mobile:" class="frn_cntry_code" id="S_mobile_footerprd" name="S_mobile" tabindex="33" onblur="check_Mobile_footerprd();" onfocus="javascript:check_Mobile_focus_footerprd(this);" autocomplete="off"><span id="m1_f" class="error_notification_footerprd" style="display:none"></span><div class="clr_p"></div>';
                    document.getElementById("change_email").innerHTML = '<input onfocus="check_Email_focus_footerprd(this);" onblur="getFremailft();" placeholder="Enter your email:" tabindex="30" name="S_email" id="S_email_footerprd" class="footerPopupEmail " type="text" autocomplete="off">';
                    document.getElementById("change_email_err").innerHTML = '<span style="display: none;" class="error_notification_footerprd" id="e1_f"></span>';

                    $("#footerPopup").addClass("new-ftr-enq");

                    document.getElementById("footerPopupPhone_ftr").value=document.getElementById("mobile-number_footer").value;
                } else {
                    document.getElementById("mobile-number_footer").style.display = 'block';
                    document.getElementById('email_field_display').style.display = "none";
                    document.getElementById('email_field_display').innerHTML = '<input onfocus="check_Email_focus_footerprd(this);" onblur="getFremailft();" placeholder="Enter your email:" tabindex="30" name="S_email" id="S_email_footerprd" class="footerPopupEmail " type="text" autocomplete="off"><span style="display: none;" class="error_notification_footerprd" id="e1_f"></span><div class="clr_p"></div>';
                    document.getElementById("change_email").innerHTML = '<input type="text" placeholder="Enter Your Mobile:" class="footerPopupPhone footerPopupPhone_india" id="S_mobile_footerprd" name="S_mobile" tabindex="29" onblur="check_Mobile_footerprd();" onfocus="javascript:check_Mobile_focus_footerprd(this);" autocomplete="off">';
                    document.getElementById("change_email_err").innerHTML = '<span id="m1_f" class="error_notification_footerprd" style="display:none"></span>';

                    $("#footerPopup").removeClass("new-ftr-enq");
              
                    document.getElementById("mobile-number_footer").style.display='block';
                }
                  
                sync_country_flag('+'+result[0].data.isd,result[0].data.iso,result[0].value);
                sphonecode = '+'+result[0].data.isd;
                countryiso = result[0].data.iso;
                scountry = result[0].value;
            }
        }, 'json');
    }
}

function open_email1() {
    if(document.getElementById('mobile-number_footer').value != "+91") {
        document.getElementById("mobile-number_footer").style.display = 'none';
        document.getElementById('email_field_display').style.display = "block";
        document.getElementById('email_field_display').innerHTML = '<input type="text" autocomplete="off"  class="footerPopupPhone " value="+91" tabindex="" name="" id="footerPopupPhone_ftr" readonly="" placeholder="+91" ><input type="text" placeholder="Enter Your Mobile:" class="frn_cntry_code" id="S_mobile_footerprd" name="S_mobile" tabindex="33" onblur="check_Mobile_footerprd();" onfocus="javascript:check_Mobile_focus_footerprd(this);" autocomplete="off"><span id="m1_f" class="error_notification_footerprd" style="display:none"></span><div class="clr_p"></div>';
        document.getElementById("change_email").innerHTML = '<input onfocus="check_Email_focus_footerprd(this);" onblur="getFremailft();" placeholder="Enter your email:" tabindex="30" name="S_email" id="S_email_footerprd" class="footerPopupEmail " type="text" autocomplete="off">';
        document.getElementById("change_email_err").innerHTML = '<span style="display: none;" class="error_notification_footerprd" id="e1_f"></span>';
        document.getElementById("footerPopupPhone_ftr").value = document.getElementById("mobile-number_footer").value;
        
        if( (cookie = im_readCookie("ImeshVisitor")) > "") {
            // document.getElementById('S_email_footerprd').value=im_getparamVal(cookie, "em");
            getFremailft();
        }

        $("#footerPopup").addClass("new-ftr-enq");
    } else {
        document.getElementById("mobile-number_footer").style.display = 'block';
        document.getElementById('email_field_display').style.display = "none";
        document.getElementById('email_field_display').innerHTML = '<input onfocus="check_Email_focus_footerprd(this);" onblur="getFremailft();" placeholder="Enter your email:" tabindex="30" name="S_email" id="S_email_footerprd" class="footerPopupEmail " type="text" autocomplete="off"><span style="display: none;" class="error_notification_footerprd" id="e1_f"></span><div class="clr_p"></div>';
        document.getElementById("change_email").innerHTML = '<input type="text" placeholder="Enter Your Mobile:" class="footerPopupPhone footerPopupPhone_india" id="S_mobile_footerprd" name="S_mobile" tabindex="29" onblur="check_Mobile_footerprd();" onfocus="javascript:check_Mobile_focus_footerprd(this);" autocomplete="off">';
        document.getElementById("change_email_err").innerHTML = '<span id="m1_f" class="error_notification_footerprd" style="display:none"></span>';
        
        $("#footerPopup").removeClass("new-ftr-enq");
        
        jQuery(".error_notification_footerprd").css("display","none");
        
        // if((cookie = im_readCookie("ImeshVisitor")) > "") {
        //     document.getElementById('S_mobile_footerprd').value = im_getparamVal(cookie, "mb1");
        // }

        enablebtnft();
    }
}

function disablebtnft() {
    document.getElementById("footerPopupSubmit").disabled = true;
}

function enablebtnft() {
	document.getElementById("footerPopupSubmit").disabled = false;
}

function getFremailft() {
	var field_val=document.footerprd_dataform.S_email.value;

	if(check_Email_footerprd()) {
	    jQuery('#S_email_footerprd').addClass('loadinggif1');

	    if(field_val != "") {
	    	var params_request = {
	           'user_name':field_val,
	           'country_iso':document.footerprd_dataform.country_iso.value,
	           'identified':1,
	           'modid':'WSITE',
	           'token':'imobile@15061981',
	           'format':'JSON',
	           'cu':0,
	           'original_referer':window.location.href,
	           'updated_using':'SMS/Email Form'
	       };

            jQuery.post("https://mapi.indiamart.com/wservce/users/login/", params_request, function(result) {
                jQuery('#S_email_footerprd').removeClass('loadinggif1');

                if(result['code'] == 200) {
                    result = result['DataCookie'];

                    if(result.fn != "") {
                        document.footerprd_dataform.S_name.value = result.fn;
                        document.footerprd_dataform.fullname.value = result.fn;
                    }

                    if(result.mb1 != "" && result[0].data.sid == "+91") {
    			    	document.getElementById("S_mobile_footerprd").value = result.mb1;
                        enablebtnft();
				    } else if(result.mb1 == "") {
				        if(document.getElementById("S_mobile_footerprd").value == '') {
				            document.getElementById("S_mobile_footerprd").value='';
                        }

                        enablebtnft();
				    }
				} else {
					if(result['message']=='ISO MisMatch') {
                        document.getElementById("e1_f").innerHTML = "Please select the correct country";
                        document.getElementById("e1_f").style.display = "block";
                        
                        if(document.getElementById("S_mobile_footerprd").value == ''){
                            document.getElementById("S_mobile_footerprd").value='';
                        }

                        disablebtnft();
				     } else {
                        if(document.getElementById("S_mobile_footerprd").value == '') {
				            document.getElementById("S_mobile_footerprd").value='';
                        }

				        enablebtnft();
				    }
                }
                
                submit_flag=true;
            }, "json");
        }
    } else {
        enablebtnft();
    }
}