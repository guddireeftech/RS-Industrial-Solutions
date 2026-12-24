// create an object for IndiaMart JavaScript Versions
var imjsv = new Object();

//  format
// imjsv[key] = [ele1, ele2, ele3];
// key is the complete http path of the javascript file
// value is an array
//  first element is the version of javascript file
//  second element is a comma separated list of javascript files on which our current file is dependent. make sure you mention the files in correct order
//  third element is the answer of whether page should be reloaded or not on update of javascript file
//  if update of the javascript file is such that API is changed and the function calls (by inline scripts on page or some other js file) will not work well then it is suggested to either reload the page or use the third argument (see below).
//  fourth element is the answer of whether javascript file should be re-included (by dynamically adding an <script> tag, with same src to get updated file and execute updated code)
// reincluding of javascript will run the complete code in that file again. it is recommended for those files where there are only function definitions. those will be updated. if file contains some function calling aur execution as well it is to be decided by the owner whether it will have any adverse affect on re-including. files which contain code to append some text MUST NOT be re-included

imjsv['//utils.imimg.com/suggest/js/jq-ac-ui.js']=[304, '../ajax.googleapis.com/ajax/libs/jquery/1.7.2/jquery.min.js', false, true];
imjsv['http://utils.imimg.com/imjsv/js/test.js']=[5, '', false, true];
imjsv['http://tv.imimg.com/video/js/video.js']=[15, '../ajax.googleapis.com/ajax/libs/jquery/1.7.2/jquery.min.js', false, true];
imjsv['//utils.imimg.com/header/js/imlogin.js']=[345, '../ajax.googleapis.com/ajax/libs/jquery/1.7.2/jquery.min.js', false, true];
imjsv['//utils.imimg.com/enquiry/js/serveEnquiry.js']=[385,'../ajax.googleapis.com/ajax/libs/jquery/1.7.2/jquery.min.js', false, true];
imjsv['http://apps.imimg.com/blform/BL_Form.js']=[9, '../ajax.googleapis.com/ajax/libs/jquery/1.7.2/jquery.min.js', false, true];
imjsv['http://apps.imimg.com/blform/eto_post_mainform_serve.js']=[2, '../ajax.googleapis.com/ajax/libs/jquery/1.7.2/jquery.min.js', false, true];
imjsv['http://apps.imimg.com/blform/eto_ofr_post_form_serve.js']=[2, '../ajax.googleapis.com/ajax/libs/jquery/1.7.2/jquery.min.js', false, true];
imjsv['//utils.imimg.com/globalhf/gl-imheader-new.js']=[81, '../ajax.googleapis.com/ajax/libs/jquery/1.7.2/jquery.min.js', false, true]; 
imjsv['http://utils.imimg.com/favourite/js/myfav.js']=[28, '../ajax.googleapis.com/ajax/libs/jquery/1.7.2/jquery.min.js', false, true];
imjsv['//utils.imimg.com/globalhf/identified_popup.js']=[144, '../ajax.googleapis.com/ajax/libs/jquery/1.7.2/jquery.min.js', false, true]; 
imjsv['//utils.imimg.com/globalhf/identified_popup.min.js']=[144, '../ajax.googleapis.com/ajax/libs/jquery/1.7.2/jquery.min.js', false, true]; 
 
// imjsv['//utils.imimg.com/per/js/p_min.js']=[10, '//ajax.googleapis.com/ajax/libs/jquery/1.7.2/jquery.min.js', false, true];
   
   
(function()
{
	var update = function()
	{
		var d = document;
		// if body is not defined yet, probably document isn't finished loading. wait for half a second and repeat
		if("undefined" === typeof(d.body) || !d.body)
		{
			window.setTimeout(update, 500);
		}
		else
		{
			// cimjsv = Current imjsv
			// if cimjsv is not defined, there is no file which is required to be updated with this method
			if("undefined" === typeof(cimjsv))
				return;

			// we will check cimjsv variable.
			// all the javascripts which need to be updated through this should add thier entries into this variable
			var includes = new Array();
			var reIncludes = new Array();
			var source = 'http://utils.imimg.com/imjsv/js.php?include=';
			for(var src in cimjsv)
			{
				var rev = imjsv[src];

				// if version defined here is greater than defined in js file, probably the js file is picked up from cache
				if(rev && rev[0] > cimjsv[src])
				{
					// if reload of current window is required
					if(rev[2])
						window.location.reload(true);
					else
					{
						// collect all javascript file names. we will create a single iframe for all those files
						if(rev[1])
							includes.push(rev[1]);
						includes.push(src);

						// check which files are required to be re-included
						if(rev[3])
						{
							reIncludes.push(src);
						}
					}
				}
				else
				{
					if(typeof(cimjsv[src]) === "undefined")
					{
					}
					else
					{
					}
				}
			}
			if(includes.length > 0)
			{
				var ifr = d.createElement('iframe');
				ifr.style.display = 'none';
				d.body.appendChild(ifr);
				ifr.src = source+includes.join(',');
			}
		}
	}

	update();
})();


