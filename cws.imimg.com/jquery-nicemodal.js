(function($){

    var settings, overlay, modal, wrapModalContent, closeButton, htmlDefaultOverflow;
    var methods = {
        init : function(options) {
            defaults = {
                    
                    width: '600px',
                    height: 'auto',
					idToClose: '#close-nicemodal',
                    defaultCloseButton: true,
                    keyCodeToClose: 27,
		            keyCodeToDoNothing: 13,
                    closeOnClickOverlay: true,
                    closeOnDblClickOverlay: false,
                    fadeSpeed: 'fast',
                    onOpenModal: function(){  },
                    onCloseModal: function(){}
                };

            settings = $.extend( {}, defaults, options );

            var $this =  $(this);

            $this.click(function(){
                var url;
               // Ve if A or button
                if ($(this).prop('tagName') == 'A') {
                    url = $(this).attr('href');
                } else {
                    url = $(this).attr('data-url');
                };
               // Open modal window passing the url to be opened
                methods.openModal(url);
                return false;
            });

        },
        fitModal: function(){
            // Get screen width
            var wW = $(window).width();
          // If the width of the modal window is larger than the screen it becomes responsive
            if (parseInt(settings.width, 10) >= wW) {
                modal
                    .css({
                        'width': '94%',
                        'height': 'auto',
                        'left': 0,
                        'top': 0,
                        'margin-top': '3%',
                        'margin-left': '3%'
                    });
            } else {        
                modal
                    .css(
                        {
                            width: settings.width,
                            height: settings.height,
                            'margin-top': '15px',
                            'margin-bottom': '20px'
                        }
                    );
                methods.centerModal();
            };
        },
      // This method only serves to centralize fixed windows and not responsive
        centerModal: function(){
            var ml = (modal.width() / 2);
            modal.css({'margin-left': -ml, 'left': '50%'});
        },
        fitOverlay: function(){
            // Lets overlay with the width and height of the browser window, as she has no scroll
  // Will always catch everything
            var wW = $(window).width();
            var wH = $(window).height();
            overlay.css({width: wW, height: wH});
        },
        openModal: function(url, options){            
		// If he passes the second argument to say that he is opening direct
            if (typeof options != 'undefined') {
                settings = $.extend( {}, settings, options );
            };
    			
			
			// Console.log(settings);
             // ****** IMPORTANT ********* //
             // Should take the scroll html before taking the screen size
             // Fit and use the overlay else or he picks the wrong screen size of discounting the scroll

             // Removes the scroll for the html not bugar the overlay or modal window
			
            htmlDefaultOverflow = $('html').css('overflow-y');
            $('html').css({overflow: ''});
            
            overlay = $('<div/>')
                .addClass('nicemodal-overlay')
                .appendTo('body');
            methods.fitOverlay();
            
            modal = $('<div/>')
                .addClass('nicemodal-window')
                .appendTo(overlay);
            methods.fitModal();
            
           // Just insert the close button if the option is true
            if (settings.defaultCloseButton) {
                closeButton = $('<div/>')
                    .addClass('nicemodal-close-button')
                    .appendTo(modal);
                closeButton.click(function(){
                    methods.closeModal();
                });
            };
                       
// The content that will be loads within this div that is inserted into the modal window
            wrapModalContent = $('<div/>').addClass('nicemodal-wrap-modal-content').appendTo(modal);
            
            // If the option is true he closes the window click on overlay
            if (settings.closeOnClickOverlay) {                
                overlay.click(function(){
                    methods.closeModal();
                });
            };
          // If the option is true he closes the window with double click on overlay
            if (settings.closeOnDblClickOverlay) {             
                overlay.dblclick(function(){
                    methods.closeModal();
                });
            };
            
           // Inserting event to close the modal for all elements that have the id as specified
             // In options
            wrapModalContent.on('click',settings.idToClose, function(){
                methods.closeModal();
                $(this).off('click', settings.idToClose);
                return false;
            });
            // Adjust as modal overlay and resize window
            $(window).on('resize', function(){
                methods.fitOverlay();
                methods.fitModal();
            });
            // Puts the propagation stop cuz if he clicks on the window detecna click on the overlay tb and closes the window.
            modal.on("click", function(e){
                e.stopPropagation();
            });
           // the event of closing the modal with the past keycode in options
            $(document).on('keyup', function(key){
                if (key.which == settings.keyCodeToClose) {
                    methods.closeModal();
                };
		 if (key.which == settings.keyCodeToDoNothing) {
			methods.closeModal();
			location.reload();
		};
            });
                        
// Makes the overlay fadein and just when does the fadein modal window
            overlay.fadeIn(function(){
                overlay.css({'overflow-y': 'auto'});
                modal.fadeIn();
            });
          // load the content from the last by url parameter and makes it fadeIn when done
             // Tb takes bg loader modal window and triggers the event onOpenModal
            wrapModalContent.load(url, function(response, status, xhr){
                $(this).fadeIn(function(){ 
                    modal.css({'background-image': 'none'});
                    switch (xhr.status){
                        case 200:
                            break;
                        case 404:
                            methods.loadError('Erro 404: The requested page was not found.');
                            break;
                        case 500:
                            methods.loadError('Erro 500: Requested page contains errors.');
                            break;
                        default:
                            methods.loadError('Erro: ' + xhr.status);
                            break;
                    };
                    settings.onOpenModal.call();
                });
            });
	    setTimeout(function(){$('.snd_btn').focus();}, 500);
        },
        closeModal: function () {
            // Remove events placed with .on when opened
            modal.off("click");
            $(window).off('resize');
            $(document).off('keyup');
                       
// Makes it to keep the scroll is not give a strange effect
            if (overlay.height() < modal.height()) {
                overlay.css({'overflow-y': 'scroll'});
            };
            
           // Anima ateh the modal window disappear from the screen by pulling it up,
            modal.animate({top: 0, 'margin-top': -(modal.height()) +'px'}, function(){
               // Fadeout in overlay modal window after climbing
                overlay.fadeOut(function(){
                   // Return to scroll the html as it was before
                    $('html').css({'overflow-y': htmlDefaultOverflow});
                   // Destroys the created divs
                    wrapModalContent.remove();
                    modal.remove();
                    overlay.remove();
                    // Call event onCloseModal
                    settings.onCloseModal.call();
// 			history.go(0);
                });
            });
        },
        loadError: function(msg){
            var alertMessage = $('<div/>').addClass('nicemodal-alert-message').text(msg);
            alertMessage.appendTo(wrapModalContent);
        }
    };

$.fn.nicemodal = function(methodOrOptions) {
    if ( methods[methodOrOptions] ) {
        return methods[ methodOrOptions ].apply( this, Array.prototype.slice.call( arguments, 1 ));
    } else if ( typeof methodOrOptions === 'object' || ! methodOrOptions ) {
        // Default to "init"
        return methods.init.apply( this, arguments );
    } else {
        $.error( 'Method ' +  methodOrOptions + ' does not exist on jQuery.pluginName' );
    }    
	
	
};

//start PopUp form frame code //
$(function(){
    $('a#popenq').nicemodal({
        width: '972px',
        keyCodeToClose: 27,
	//keyCodeToDoNothing: 13,
        defaultCloseButton: true,
        closeOnClickOverlay: false,
        closeOnDblClickOverlay: false
    });
});
//end PopUp form frame code //


})(jQuery);
