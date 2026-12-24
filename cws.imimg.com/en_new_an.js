
/*
International Telephone Input v3.7.1
https://github.com/Bluefieldscom/intl-tel-input.git
*/
// wrap in UMD - see https://github.com/umdjs/umd/blob/master/jqueryPlugin.js
(function(factory) {
    if (typeof define === "function" && define.amd) {
        define([ "jquery" ], function($) {
            factory($, window, document);
        });
    } else {
        factory(jQuery, window, document);
    }
})(function($, window, document, undefined) {
    "use strict";
    var pluginName = "intlTelInputs", id = 1, // give each instance it's own id for namespaced event handling
    defaults = {
        // automatically format the number according to the selected country
        autoFormat: true,
        // if there is just a dial code in the input: remove it on blur, and re-add it on focus
        autoHideDialCode: true,
        // default country
        defaultCountry: "in_ctry",
        // token for ipinfo - required for https or over 1000 daily page views support
        ipinfoToken: "",
        // don't insert international dial codes
        nationalMode: false,
        // number type to use for placeholders
        numberType: "MOBILE",
        // display only these countries
        onlyCountries: [],
        // the countries at the top of the list. defaults to united states and united kingdom
        preferredCountries: ["in_ctry","us_ctry","uk_ctry"],
        // make the dropdown the same width as the input
        responsiveDropdown: false,
        // specify the path to the libphonenumber script to enable validation/formatting
        utilsScript: ""
    }, keys = {
        UP: 38,
        DOWN: 40,
        ENTER: 13,
        ESC: 27,
        PLUS: 43,
        A: 65,
        Z: 90,
        ZERO: 48,
        NINE: 57,
        SPACE: 32,
        BSPACE: 8,
        DEL: 46,
        CTRL: 17,
        CMD1: 91,
        // Chrome
        CMD2: 224
    }, windowLoaded = false;
    // keep track of if the window.load event has fired as impossible to check after the fact
    $(window).load(function() {
        windowLoaded = true;
    });
    function Plugin(element, options) {
        this.element = element;
        this.options = $.extend({}, defaults, options);
        this._defaults = defaults;
        // event namespace
        this.ns = "." + pluginName + id++;
        // Chrome, FF, Safari, IE9+
        this.isGoodBrowser = Boolean(element.setSelectionRange);
        this.hadInitialPlaceholder = Boolean($(element).attr("placeholder"));
        this._name = pluginName;
        this.init();
    }
    Plugin.prototype = {
        init: function() {
            var that = this;
            // if defaultCountry is set to "auto", we must do a lookup first
            if (this.options.defaultCountry == "auto") {
                // reset this in case lookup fails
                this.options.defaultCountry = "";
                var ipinfoURL = "//ipinfo.io";
                if (this.options.ipinfoToken) {
                    ipinfoURL += "?token=" + this.options.ipinfoToken;
                }
                $.get(ipinfoURL, function(response) {
                    if (response && response.country) {
                        that.options.defaultCountry = response.country.toLowerCase();
                    }
                }, "jsonp").always(function() {
                    that._ready();
                });
            } else {
                this._ready();
            }
        },
        _ready: function() {
            // if in nationalMode, disable options relating to dial codes
            if (this.options.nationalMode) {
                this.options.autoHideDialCode = false;
            }
            // IE Mobile doesn't support the keypress event (see issue 68) which makes autoFormat impossible
            if (navigator.userAgent.match(/IEMobile/i)) {
                this.options.autoFormat = false;
            }
            // auto enable responsiveDropdown mode on small screens (dropdown is currently set to 430px in CSS)
            if (window.innerWidth < 500) {
                this.options.responsiveDropdown = true;
            }
            // process all the data: onlyCountries, preferredCountries etc
            this._processCountryData();
            // generate the markup
            this._generateMarkup();
            // set the initial state of the input value and the selected flag
            this._setInitialState();
            // start all of the event listeners: autoHideDialCode, input keydown, selectedFlag click
            this._initListeners();
        },
        /********************
   *  PRIVATE METHODS
   ********************/
        // prepare all of the country data, including onlyCountries and preferredCountries options
        _processCountryData: function() {
            // set the instances country data objects
            this._setInstanceCountryData();
            // set the preferredCountries property
            this._setPreferredCountries();
        },
        // add a country code to this.countryCodes
        _addCountryCode: function(iso2, dialCode, priority) {
            if (!(dialCode in this.countryCodes)) {
                this.countryCodes[dialCode] = [];
            }
            var index = priority || 0;
            this.countryCodes[dialCode][index] = iso2;
        },
        // process onlyCountries array if present, and generate the countryCodes map
        _setInstanceCountryData: function() {
            var i;
            // process onlyCountries option
            if (this.options.onlyCountries.length) {
                this.countries = [];
                for (i = 0; i < allCountries.length; i++) {
                    if ($.inArray(allCountries[i].iso2, this.options.onlyCountries) != -1) {
                        this.countries.push(allCountries[i]);
                    }
                }
            } else {
                this.countries = allCountries;
            }
            // generate countryCodes map
            this.countryCodes = {};
            for (i = 0; i < this.countries.length; i++) {
                var c = this.countries[i];
                this._addCountryCode(c.iso2, c.dialCode, c.priority);
                // area codes
                if (c.areaCodes) {
                    for (var j = 0; j < c.areaCodes.length; j++) {
                        // full dial code is country code + dial code
                        this._addCountryCode(c.iso2, c.dialCode + c.areaCodes[j]);
                    }
                }
            }
        },
        // process preferred countries - iterate through the preferences,
        // fetching the country data for each one
        _setPreferredCountries: function() {
            this.preferredCountries = [];
            for (var i = 0; i < this.options.preferredCountries.length; i++) {
                var countryCode = this.options.preferredCountries[i], countryData = this._getCountryData(countryCode, false, true);
                if (countryData) {
                    this.preferredCountries.push(countryData);
                }
            }
        },
        // generate all of the markup for the plugin: the selected flag overlay, and the dropdown
        _generateMarkup: function() {
            // telephone input
            this.telInput = $(this.element);
            // containers (mostly for positioning)
            this.telInput.wrap($("<div>", {
                "class": "intl-tel-input"
            }));
            var flagsContainer = $("<div>", {
                "class": "flag-dropdown"
            }).insertAfter(this.telInput);
            // currently selected flag (displayed to left of input)
            var selectedFlag = $("<div>", {
                "class": "selected-flag"
            }).appendTo(flagsContainer);
            this.selectedFlagInner = $("<div>", {
                "class": "flag_ctry"
            }).appendTo(selectedFlag);
            // CSS triangle
            $("<div>", {
                "class": "arrow_ctry"
            }).appendTo(this.selectedFlagInner);
            // country list contains: preferred countries, then divider, then all countries
            this.countryList = $("<ul>", {
                "class": "country-list v-hide_ctry"
            }).appendTo(flagsContainer);
            if (this.preferredCountries.length) {
                this._appendListItems(this.preferredCountries, "preferred");
                $("<li>", {
                    "class": "divider_ctry"
                }).appendTo(this.countryList);
            }
            this._appendListItems(this.countries, "");
            // now we can grab the dropdown height, and hide it properly
            this.dropdownHeight = this.countryList.outerHeight();
            this.countryList.removeClass("v-hide_ctry").addClass("hide_ctry");
            // and set the width
            if (this.options.responsiveDropdown) {
                this.countryList.outerWidth(this.telInput.outerWidth());
            }
            // this is useful in lots of places
            this.countryListItems = this.countryList.children(".country_ctry");
            //Change the CSS of intel-tel-input to align with the name field in the form
            document.getElementById("mobile-number_pop").parentElement.style.position = "absolute";
            document.getElementById("mobile-number_pop").parentElement.style.top = "74px";
            document.getElementById("mobile-number_pop").parentElement.style.margin = "8px 0";
        },
        // add a country <li> to the countryList <ul> container
        _appendListItems: function(countries, className) {
            // we create so many DOM elements, I decided it was faster to build a temp string
            // and then add everything to the DOM in one go at the end
            var tmp = "";
            // for each country
            for (var i = 0; i < countries.length; i++) {
                var c = countries[i];
                // open the list item
                tmp += "<li class='country_ctry " + className + "' data-dial-code='" + c.dialCode + "' data-country-code='" + c.iso2 + "'>";
                // add the flag
                tmp += "<div class='flag_ctry " + c.iso2 + "'></div>";
                // and the country name and dial code
                tmp += "<span class='country-name'>" + c.name + "</span>";
                tmp += "<span class='dial-code_crty'>+" + c.dialCode + "</span>";
                // close the list item
                tmp += "</li>";
            }
            this.countryList.append(tmp);
        },
        // set the initial state of the input value and the selected flag
        _setInitialState: function() {
            var val = this.telInput.val();
            // if there is a number, and it's valid, we can go ahead and set the flag, else fall back to default
            if (this._getDialCode(val)) {
                this._updateFlagFromNumber(val);
            } else {
                var defaultCountry;
                // check the defaultCountry option, else fall back to the first in the list
                if (this.options.defaultCountry) {
                    defaultCountry = this._getCountryData(this.options.defaultCountry, false, false);
                } else {
                    defaultCountry = this.preferredCountries.length ? this.preferredCountries[0] : this.countries[0];
                }
                this._selectFlag(defaultCountry.iso2);
                // if empty, insert the default dial code (this function will check !nationalMode and !autoHideDialCode)
                if (!val) {
                    this._updateDialCode(defaultCountry.dialCode, false);
                }
            }
            // format
            if (val) {
                // this wont be run after _updateDialCode as that's only called if no val
                this._updateVal(val, false);
            }
        },
        // initialise the main event listeners: input keyup, and click selected flag
        _initListeners: function() {
            var that = this;
            this._initKeyListeners();
            // autoFormat prevents the change event from firing, so we need to check for changes between focus and blur in order to manually trigger it
            if (this.options.autoHideDialCode || this.options.autoFormat) {
                this._initFocusListeners();
            }
            // hack for input nested inside label: clicking the selected-flag to open the dropdown would then automatically trigger a 2nd click on the input which would close it again
            var label = this.telInput.closest("label");
            if (label.length) {
                label.on("click" + this.ns, function(e) {
                    // if the dropdown is closed, then focus the input, else ignore the click
                    if (that.countryList.hasClass("hide_ctry")) {
                        that.telInput.focus();
                    } else {
                        e.preventDefault();
                    }
                });
            }
            // toggle country dropdown on click
            var selectedFlag = this.selectedFlagInner.parent();
            selectedFlag.on("click" + this.ns, function(e) {
                // only intercept this event if we're opening the dropdown
                // else let it bubble up to the top ("click-off-to-close" listener)
                // we cannot just stopPropagation as it may be needed to close another instance
                if (that.countryList.hasClass("hide_ctry") && !that.telInput.prop("disabled")) {
                    that._showDropdown();
                }
            });
            // if the user has specified the path to the utils script, fetch it on window.load
            if (this.options.utilsScript) {
                // if the plugin is being initialised after the window.load event has already been fired
                if (windowLoaded) {
                    this.loadUtils();
                } else {
                    // wait until the load event so we don't block any other requests e.g. the flags image
                    $(window).load(function() {
                        that.loadUtils();
                    });
                }
            }
        },
        _initKeyListeners: function() {
            var that = this;
            if (this.options.autoFormat) {
                // format number and update flag on keypress
                // use keypress event as we want to ignore all input except for a select few keys,
                // but we dont want to ignore the navigation keys like the arrows etc.
                // NOTE: no point in refactoring this to only bind these listeners on focus/blur because then you would need to have those 2 listeners running the whole time anyway...
                this.telInput.on("keypress" + this.ns, function(e) {
                    // 32 is space, and after that it's all chars (not meta/nav keys)
                    // this fix is needed for Firefox, which triggers keypress event for some meta/nav keys
                    // Update: also ignore if this is a metaKey e.g. FF and Safari trigger keypress on the v of Ctrl+v
                    // Update: also check that we have utils before we do any autoFormat stuff
                    if (e.which >= keys.SPACE && !e.metaKey && window.intlTelInputUtils) {
                        e.preventDefault();
                        // allowed keys are just numeric keys and plus
                        // we must allow plus for the case where the user does select-all and then hits plus to start typing a new number. we could refine this logic to first check that the selection contains a plus, but that wont work in old browsers, and I think it's overkill anyway
                        var isAllowedKey = e.which >= keys.ZERO && e.which <= keys.NINE || e.which == keys.PLUS, input = that.telInput[0], noSelection = that.isGoodBrowser && input.selectionStart == input.selectionEnd, max = that.telInput.attr("maxlength"), // assumes that if max exists, it is >0
                        isBelowMax = max ? that.telInput.val().length < max : true;
                        // first: ensure we dont go over maxlength. we must do this here to prevent adding digits in the middle of the number
                        // still reformat even if not an allowed key as they could by typing a formatting char, but ignore if there's a selection as doesn't make sense to replace selection with illegal char and then immediately remove it
                        if (isBelowMax && (isAllowedKey || noSelection)) {
                            var newChar = isAllowedKey ? String.fromCharCode(e.which) : null;
                            that._handleInputKey(newChar, true);
                        }
                        if (!isAllowedKey) {
                            that.telInput.trigger("invalidkey");
                        }
                    }
                });
            }
            // handle keyup event
            // for autoFormat: we use keyup to catch delete events after the fact
            this.telInput.on("keyup" + this.ns, function(e) {
                // the "enter" key event from selecting a dropdown item is triggered here on the input, because the document.keydown handler that initially handles that event triggers a focus on the input, and so the keyup for that same key event gets triggered here. weird, but just make sure we dont bother doing any re-formatting in this case (we've already done preventDefault in the keydown handler, so it wont actually submit the form or anything).
                if (e.which == keys.ENTER) {} else if (that.options.autoFormat && window.intlTelInputUtils) {
                    var isCtrl = e.which == keys.CTRL || e.which == keys.CMD1 || e.which == keys.CMD2, input = that.telInput[0], // noSelection defaults to false for bad browsers, else would be reformatting on all ctrl keys e.g. select-all/copy
                    noSelection = that.isGoodBrowser && input.selectionStart == input.selectionEnd, // cursorAtEnd defaults to false for bad browsers else they would never get a reformat on delete
                    cursorAtEnd = that.isGoodBrowser && input.selectionStart == that.telInput.val().length;
                    // if delete in the middle: reformat with no suffix (no need to reformat if delete at end)
                    // if backspace: reformat with no suffix (need to reformat if at end to remove any lingering suffix - this is a feature)
                    // if ctrl and no selection (i.e. could have just been a paste): reformat (if cursorAtEnd: add suffix)
                    if (e.which == keys.DEL && !cursorAtEnd || e.which == keys.BSPACE || isCtrl && noSelection) {
                        // important to remember never to add suffix on any delete key as can fuck up in ie8 so you can never delete a formatting char at the end
                        that._handleInputKey(null, isCtrl && cursorAtEnd);
                    }
                    // prevent deleting the plus (if not in nationalMode)
                    if (!that.options.nationalMode) {
                        var val = that.telInput.val();
                        if (val.substr(0, 1) != "+") {
                            // newCursorPos is current pos + 1 to account for the plus we are about to add
                            var newCursorPos = that.isGoodBrowser ? input.selectionStart + 1 : 0;
                            that.telInput.val("+" + val);
                            if (that.isGoodBrowser) {
                                input.setSelectionRange(newCursorPos, newCursorPos);
                            }
                        }
                    }
                } else {
                    // if no autoFormat, just update flag
                    that._updateFlagFromNumber(that.telInput.val());
                }
            });
        },
        // when autoFormat is enabled: handle various key events on the input: the 2 main situations are 1) adding a new number character, which will replace any selection, reformat, and try to preserve the cursor position. and 2) reformatting on backspace, or paste event
        _handleInputKey: function(newNumericChar, addSuffix) {
            var val = this.telInput.val(), newCursor = null, cursorAtEnd = false, // raw DOM element
            input = this.telInput[0];
            if (this.isGoodBrowser) {
                var selectionEnd = input.selectionEnd, originalLen = val.length;
                cursorAtEnd = selectionEnd == originalLen;
                // if handling a new number character: insert it in the right place and calculate the new cursor position
                if (newNumericChar) {
                    // replace any selection they may have made with the new char
                    val = val.substr(0, input.selectionStart) + newNumericChar + val.substring(selectionEnd, originalLen);
                    // if the cursor was not at the end then calculate it's new pos
                    if (!cursorAtEnd) {
                        newCursor = selectionEnd + (val.length - originalLen);
                    }
                } else {
                    // here we're not handling a new char, we're just doing a re-format, but we still need to maintain the cursor position
                    newCursor = input.selectionStart;
                }
            } else if (newNumericChar) {
                val += newNumericChar;
            }
            // update the number and flag
            this.setNumber(val, addSuffix);
            // update the cursor position
            if (this.isGoodBrowser) {
                // if it was at the end, keep it there
                if (cursorAtEnd) {
                    newCursor = this.telInput.val().length;
                }
                input.setSelectionRange(newCursor, newCursor);
            }
        },
        // listen for focus and blur
        _initFocusListeners: function() {
            var that = this;
            if (this.options.autoHideDialCode) {
                // mousedown decides where the cursor goes, so if we're focusing we must preventDefault as we'll be inserting the dial code, and we want the cursor to be at the end no matter where they click
                this.telInput.on("mousedown" + this.ns, function(e) {
                    if (!that.telInput.is(":focus") && !that.telInput.val()) {
                        e.preventDefault();
                        // but this also cancels the focus, so we must trigger that manually
                        that.telInput.focus();
                    }
                });
            }
            this.telInput.on("focus" + this.ns, function() {
                var value = that.telInput.val();
                // save this to compare on blur
                that.telInput.data("focusVal", value);
                if (that.options.autoHideDialCode) {
                    // on focus: if empty, insert the dial code for the currently selected flag
                    if (!value) {
                        that._updateVal("+" + that.selectedCountryData.dialCode, true);
                        // after auto-inserting a dial code, if the first key they hit is '+' then assume they are entering a new number, so remove the dial code. use keypress instead of keydown because keydown gets triggered for the shift key (required to hit the + key), and instead of keyup because that shows the new '+' before removing the old one
                        that.telInput.one("keypress.plus" + that.ns, function(e) {
                            if (e.which == keys.PLUS) {
                                // if autoFormat is enabled, this key event will have already have been handled by another keypress listener (hence we need to add the "+"). if disabled, it will be handled after this by a keyup listener (hence no need to add the "+").
                                var newVal = that.options.autoFormat && window.intlTelInputUtils ? "+" : "";
                                that.telInput.val(newVal);
                            }
                        });
                        // after tabbing in, make sure the cursor is at the end we must use setTimeout to get outside of the focus handler as it seems the selection happens after that
                        setTimeout(function() {
                            var input = that.telInput[0];
                            if (that.isGoodBrowser) {
                                var len = that.telInput.val().length;
                                input.setSelectionRange(len, len);
                            }
                        });
                    }
                }
            });
            this.telInput.on("blur" + this.ns, function() {
                if (that.options.autoHideDialCode) {
                    // on blur: if just a dial code then remove it
                    var value = that.telInput.val(), startsPlus = value.substr(0, 1) == "+";
                    if (startsPlus) {
                        var numeric = that._getNumeric(value);
                        // if just a plus, or if just a dial code
                        if (!numeric || that.selectedCountryData.dialCode == numeric) {
                          //  that.telInput.val("");
                        }
                    }
                    // remove the keypress listener we added on focus
                    that.telInput.off("keypress.plus" + that.ns);
                }
                // if autoFormat, we must manually trigger change event if value has changed
                if (that.options.autoFormat && window.intlTelInputUtils && that.telInput.val() != that.telInput.data("focusVal")) {
                    that.telInput.trigger("change");
                }
            });
        },
        // extract the numeric digits from the given string
        _getNumeric: function(s) {
            return s.replace(/\D/g, "");
        },
        // show the dropdown
        _showDropdown: function() {
            this._setDropdownPosition();
            // update highlighting and scroll to active list item
            var activeListItem = this.countryList.children(".active");
            this._highlightListItem(activeListItem);
            // show it
            this.countryList.removeClass("hide_ctry");
            this._scrollTo(activeListItem);
            // bind all the dropdown-related listeners: mouseover, click, click-off, keydown
            this._bindDropdownListeners();
            // update the arrow
            this.selectedFlagInner.children(".arrow_ctry").addClass("up_ctry");
        },
        // decide where to position dropdown (depends on position within viewport, and scroll)
        _setDropdownPosition: function() {
            var inputTop = this.telInput.offset().top, windowTop = $(window).scrollTop(), // dropdownFitsBelow = (dropdownBottom < windowBottom)
            dropdownFitsBelow = inputTop + this.telInput.outerHeight() + this.dropdownHeight < windowTop + $(window).height(), dropdownFitsAbove = inputTop - this.dropdownHeight > windowTop;
            // dropdownHeight - 1 for border
            var cssTop = !dropdownFitsBelow && dropdownFitsAbove ? "-" + (this.dropdownHeight - 1) + "px" : "";
            this.countryList.css("top", cssTop);
        },
        // we only bind dropdown listeners when the dropdown is open
        _bindDropdownListeners: function() {
            var that = this;
            // when mouse over a list item, just highlight that one
            // we add the class "highlight", so if they hit "enter" we know which one to select
            this.countryList.on("mouseover" + this.ns, ".country_ctry", function(e) {
                that._highlightListItem($(this));
            });
            // listen for country selection
            this.countryList.on("click" + this.ns, ".country_ctry", function(e) {
                that._selectListItem($(this));
            });
            // click off to close
            // (except when this initial opening click is bubbling up)
            // we cannot just stopPropagation as it may be needed to close another instance
            var isOpening = true;
            $("html").on("click" + this.ns, function(e) {
                if (!isOpening) {
                    that._closeDropdown();
                }
                isOpening = false;
            });
            // listen for up/down scrolling, enter to select, or letters to jump to country name.
            // use keydown as keypress doesn't fire for non-char keys and we want to catch if they
            // just hit down and hold it to scroll down (no keyup event).
            // listen on the document because that's where key events are triggered if no input has focus
            var query = "", queryTimer = null;
            $(document).on("keydown" + this.ns, function(e) {
                // prevent down key from scrolling the whole page,
                // and enter key from submitting a form etc
                e.preventDefault();
                if (e.which == keys.UP || e.which == keys.DOWN) {
                    // up and down to navigate
                    that._handleUpDownKey(e.which);
                } else if (e.which == keys.ENTER) {
                    // enter to select
                    that._handleEnterKey();
                } else if (e.which == keys.ESC) {
                    // esc to close
                    that._closeDropdown();
                } else if (e.which >= keys.A && e.which <= keys.Z || e.which == keys.SPACE) {
                    // upper case letters (note: keyup/keydown only return upper case letters)
                    // jump to countries that start with the query string
                    if (queryTimer) {
                        clearTimeout(queryTimer);
                    }
                    query += String.fromCharCode(e.which);
                    that._searchForCountry(query);
                    // if the timer hits 1 second, reset the query
                    queryTimer = setTimeout(function() {
                        query = "";
                    }, 1e3);
                }
            });
        },
        // highlight the next/prev item in the list (and ensure it is visible)
        _handleUpDownKey: function(key) {
            var current = this.countryList.children(".highlight_ctry").first();
            var next = key == keys.UP ? current.prev() : current.next();
            if (next.length) {
                // skip the divider
                if (next.hasClass("divider_ctry")) {
                    next = key == keys.UP ? next.prev() : next.next();
                }
                this._highlightListItem(next);
                this._scrollTo(next);
            }
        },
        // select the currently highlighted item
        _handleEnterKey: function() {
            var currentCountry = this.countryList.children(".highlight_ctry").first();
            if (currentCountry.length) {
                this._selectListItem(currentCountry);
            }
        },
        // find the first list item whose name starts with the query string
        _searchForCountry: function(query) {
            for (var i = 0; i < this.countries.length; i++) {
                if (this._startsWith(this.countries[i].name, query)) {
                    var listItem = this.countryList.children("[data-country-code=" + this.countries[i].iso2 + " ]").not(".preferred");
                    // update highlighting and scroll
                    this._highlightListItem(listItem);
                    this._scrollTo(listItem, true);
                    break;
                }
            }
        },
        // check if (uppercase) string a starts with string b
        _startsWith: function(a, b) {
            return a.substr(0, b.length).toUpperCase() == b;
        },
        // update the input's value to the given val
        // if autoFormat=true, format it first according to the country-specific formatting rules
        _updateVal: function(val, addSuffix) {
            var formatted;
            if (this.options.autoFormat && window.intlTelInputUtils) {
                formatted = intlTelInputUtils.formatNumber(val, this.selectedCountryData.iso2, addSuffix);
                // ensure we dont go over maxlength. we must do this here to truncate any formatting suffix, and also handle paste events
                var max = this.telInput.attr("maxlength");
                if (max && formatted.length > max) {
                    formatted = formatted.substr(0, max);
                }
            } else {
                // no autoFormat, so just insert the original value
                formatted = val;
            }
            this.telInput.val(formatted);
        },
        // check if need to select a new flag based on the given number
        _updateFlagFromNumber: function(number) {
            // if we're in nationalMode and we're on US/Canada, make sure the number starts with a +1 so _getDialCode will be able to extract the area code
            // update: if we dont yet have selectedCountryData, but we're here (trying to update the flag from the number), that means we're initialising the plugin with a number that already has a dial code, so fine to ignore this bit
            if (this.options.nationalMode && this.selectedCountryData && this.selectedCountryData.dialCode == "1" && number.substr(0, 1) != "+") {
                number = "+1" + number;
            }
            // try and extract valid dial code from input
            var dialCode = this._getDialCode(number);
            if (dialCode) {
                // check if one of the matching countries is already selected
                var countryCodes = this.countryCodes[this._getNumeric(dialCode)], alreadySelected = false;
                if (this.selectedCountryData) {
                    for (var i = 0; i < countryCodes.length; i++) {
                        if (countryCodes[i] == this.selectedCountryData.iso2) {
                            alreadySelected = true;
                        }
                    }
                }
                // if a matching country is not already selected (or this is an unknown NANP area code): choose the first in the list
                if (!alreadySelected || this._isUnknownNanp(number, dialCode)) {
                    // if using onlyCountries option, countryCodes[0] may be empty, so we must find the first non-empty index
                    for (var j = 0; j < countryCodes.length; j++) {
                        if (countryCodes[j]) {
                            this._selectFlag(countryCodes[j]);
                            break;
                        }
                    }
                }
            }
        },
        // check if the given number contains an unknown area code from the North American Numbering Plan i.e. the only dialCode that could be extracted was +1 but the actual number's length is >=4
        _isUnknownNanp: function(number, dialCode) {
            return dialCode == "+1" && this._getNumeric(number).length >= 4;
        },
        // remove highlighting from other list items and highlight the given item
        _highlightListItem: function(listItem) {
            this.countryListItems.removeClass("highlight_ctry");
            listItem.addClass("highlight_ctry");
        },
        // find the country data for the given country code
        // the ignoreOnlyCountriesOption is only used during init() while parsing the onlyCountries array
        _getCountryData: function(countryCode, ignoreOnlyCountriesOption, allowFail) {
            var countryList = ignoreOnlyCountriesOption ? allCountries : this.countries;
            for (var i = 0; i < countryList.length; i++) {
                if (countryList[i].iso2 == countryCode) {
                    return countryList[i];
                }
            }
            if (allowFail) {
                return null;
            } else {
                throw new Error("No country data for '" + countryCode + "'");
            }
        },
        // select the given flag, update the placeholder and the active list item
        _selectFlag: function(countryCode) {
            // do this first as it will throw an error and stop if countryCode is invalid
            this.selectedCountryData = this._getCountryData(countryCode, false, false);
        var ctry_code=countryCode.toUpperCase();
         ctry_code=ctry_code.substr(0, 2);
            
            this.selectedFlagInner.attr("class", "flag_ctry " + countryCode);
         var ccode = "+" + this.selectedCountryData.dialCode;
        var cname =this.selectedCountryData.name;
        var indexof = cname.indexOf("(");
        if(indexof != -1){cname = cname.substr(0, indexof);}
        $.trim(cname);
        sync_country_flag(ccode,ctry_code,cname,countryCode);
            // update the selected country's title attribute
            var title = this.selectedCountryData.name + ": +" + this.selectedCountryData.dialCode;
            //this.selectedFlagInner.parent().attr("title", title);
            // and the input's placeholder
            this._updatePlaceholder();
            // update the active list item
            var listItem = this.countryListItems.children(".flag_ctry." + countryCode).first().parent();
            this.countryListItems.removeClass("active");
            listItem.addClass("active");
        },
        // update the input placeholder to an example number from the currently selected country
        _updatePlaceholder: function() {
            if (window.intlTelInputUtils && !this.hadInitialPlaceholder) {
                var iso2 = this.selectedCountryData.iso2, numberType = intlTelInputUtils.numberType[this.options.numberType || "FIXED_LINE" ], placeholder = intlTelInputUtils.getExampleNumber(iso2, this.options.nationalMode, numberType);
                this.telInput.attr("placeholder", placeholder);
            }
        },
        // called when the user selects a list item from the dropdown
        _selectListItem: function(listItem) {
            // update selected flag and active list item
            var countryCode = listItem.attr("data-country-code");
            this._selectFlag(countryCode);
            this._closeDropdown();
            this._updateDialCode(listItem.attr("data-dial-code"), true);
            // always fire the change event as even if nationalMode=true (and we haven't updated the input val), the system as a whole has still changed - see country-sync example. think of it as making a selection from a select element.
            this.telInput.trigger("change");
            // focus the input
            this.telInput.focus();
        },
        // close the dropdown and unbind any listeners
        _closeDropdown: function() {
            this.countryList.addClass("hide_ctry");
            // update the arrow
            this.selectedFlagInner.children(".arrow_ctry").removeClass("up_ctry");
            // unbind key events
            $(document).off(this.ns);
            // unbind click-off-to-close
            $("html").off(this.ns);
            // unbind hover and click listeners
            this.countryList.off(this.ns);
        },
        // check if an element is visible within it's container, else scroll until it is
        _scrollTo: function(element, middle) {
            var container = this.countryList, containerHeight = container.height(), containerTop = container.offset().top, containerBottom = containerTop + containerHeight, elementHeight = element.outerHeight(), elementTop = element.offset().top, elementBottom = elementTop + elementHeight, newScrollTop = elementTop - containerTop + container.scrollTop(), middleOffset = containerHeight / 2 - elementHeight / 2;
            if (elementTop < containerTop) {
                // scroll up
                if (middle) {
                    newScrollTop -= middleOffset;
                }
                container.scrollTop(newScrollTop);
            } else if (elementBottom > containerBottom) {
                // scroll down
                if (middle) {
                    newScrollTop += middleOffset;
                }
                var heightDifference = containerHeight - elementHeight;
                container.scrollTop(newScrollTop - heightDifference);
            }
        },
        // replace any existing dial code with the new one (if not in nationalMode)
        // also we need to know if we're focusing for a couple of reasons e.g. if so, we want to add any formatting suffix, also if the input is empty and we're not in nationalMode, then we want to insert the dial code
        _updateDialCode: function(newDialCode, focusing) {
            var inputVal = this.telInput.val(), newNumber;
            // save having to pass this every time
            newDialCode = "+" + newDialCode;
            if (this.options.nationalMode && inputVal.substr(0, 1) != "+") {
                // if nationalMode, we just want to re-format
                newNumber = inputVal;
            } else if (inputVal) {
                // if the previous number contained a valid dial code, replace it
                // (if more than just a plus character)
                var prevDialCode = this._getDialCode(inputVal);
                if (prevDialCode.length > 1) {
                    newNumber = inputVal.replace(prevDialCode, newDialCode);
                } else {
                    // if the previous number didn't contain a dial code, we should persist it
                    var existingNumber = inputVal.substr(0, 1) != "+" ? $.trim(inputVal) : "";
                    newNumber = newDialCode + existingNumber;
                }
            } else {
                newNumber = !this.options.autoHideDialCode || focusing ? newDialCode : "";
            }
            this._updateVal(newNumber, focusing);
        },
        // try and extract a valid international dial code from a full telephone number
        // Note: returns the raw string inc plus character and any whitespace/dots etc
        _getDialCode: function(number) {
            var dialCode = "";
            // only interested in international numbers (starting with a plus)
            if (number.charAt(0) == "+") {
                var numericChars = "";
                // iterate over chars
                for (var i = 0; i < number.length; i++) {
                    var c = number.charAt(i);
                    // if char is number
                    if ($.isNumeric(c)) {
                        numericChars += c;
                        // if current numericChars make a valid dial code
                        if (this.countryCodes[numericChars]) {
                            // store the actual raw string (useful for matching later)
                            dialCode = number.substr(0, i + 1);
                        }
                        // longest dial code is 4 chars
                        if (numericChars.length == 4) {
                            dialCode = number.substr(0, i + 1);
                        }
                    }
                }
            }
            return dialCode;
        },
        /********************
   *  PUBLIC METHODS
   ********************/
        // remove plugin
        destroy: function() {
            // make sure the dropdown is closed (and unbind listeners)
            this._closeDropdown();
            // key events, and focus/blur events if autoHideDialCode=true
            this.telInput.off(this.ns);
            // click event to open dropdown
            this.selectedFlagInner.parent().off(this.ns);
            // label click hack
            this.telInput.closest("label").off(this.ns);
            // remove markup
            var container = this.telInput.parent();
            container.before(this.telInput).remove();
        },
        // format the number to E164
        getCleanNumber: function() {
            if (window.intlTelInputUtils) {
                return intlTelInputUtils.formatNumberE164(this.telInput.val(), this.selectedCountryData.iso2);
            }
            return "";
        },
        // get the type of the entered number e.g. landline/mobile
        getNumberType: function() {
            if (window.intlTelInputUtils) {
                return intlTelInputUtils.getNumberType(this.telInput.val(), this.selectedCountryData.iso2);
            }
            return -99;
        },
        // get the country data for the currently selected flag
        getSelectedCountryData: function() {
            // if this is undefined, the plugin will return it's instance instead, so in that case an empty object makes more sense
            return this.selectedCountryData || {};
        },
        // get the validation error
        getValidationError: function() {
            if (window.intlTelInputUtils) {
                return intlTelInputUtils.getValidationError(this.telInput.val(), this.selectedCountryData.iso2);
            }
            return -99;
        },
        // validate the input val - assumes the global function isValidNumber (from utilsScript)
        isValidNumber: function() {
            var val = $.trim(this.telInput.val()), countryCode = this.options.nationalMode ? this.selectedCountryData.iso2 : "", // libphonenumber allows alpha chars, but in order to allow that, we'd need a method to retrieve the processed number, with letters replaced with numbers
            containsAlpha = /[a-zA-Z]/.test(val);
            if (!containsAlpha && window.intlTelInputUtils) {
                return intlTelInputUtils.isValidNumber(val, countryCode);
            }
            return false;
        },
        // load the utils script
        loadUtils: function(path) {
            var utilsScript = path || this.options.utilsScript;
            if (!$.fn[pluginName].loadedUtilsScript && utilsScript) {
                // don't do this twice! (dont just check if the global intlTelInputUtils exists as if init plugin multiple times in quick succession, it may not have finished loading yet)
                $.fn[pluginName].loadedUtilsScript = true;
                // dont use $.getScript as it prevents caching
                $.ajax({
                    url: utilsScript,
                    success: function() {
                        // tell all instances the utils are ready
                        $(".intl-tel-input input").intlTelInputs("utilsLoaded");
                    },
                    dataType: "script",
                    cache: true
                });
            }
        },
        // update the selected flag, and update the input val accordingly
        selectCountry: function(countryCode) {
            // check if already selected
            if (!this.selectedFlagInner.hasClass(countryCode)) {
                this._selectFlag(countryCode);
                this._updateDialCode(this.selectedCountryData.dialCode, false);
            }
        },
        // set the input value and update the flag
        setNumber: function(number, addSuffix) {
            // ensure starts with plus
            if (!this.options.nationalMode && number.substr(0, 1) != "+") {
                number = "+" + number;
            }
            // we must update the flag first, which updates this.selectedCountryData, which is used later for formatting the number before displaying it
            this._updateFlagFromNumber(number);
            this._updateVal(number, addSuffix);
        },
        // this is called when the utils are ready
        utilsLoaded: function() {
            // if autoFormat is enabled and there's an initial value in the input, then format it
            if (this.options.autoFormat && this.telInput.val()) {
                this._updateVal(this.telInput.val());
            }
            this._updatePlaceholder();
        }
    };
    // adapted to allow public functions
    // using https://github.com/jquery-boilerplate/jquery-boilerplate/wiki/Extending-jQuery-Boilerplate
    $.fn[pluginName] = function(options) {
        var args = arguments;
        // Is the first parameter an object (options), or was omitted,
        // instantiate a new instance of the plugin.
        if (options === undefined || typeof options === "object") {
            return this.each(function() {
                if (!$.data(this, "plugin_" + pluginName)) {
                    $.data(this, "plugin_" + pluginName, new Plugin(this, options));
                }
            });
        } else if (typeof options === "string" && options[0] !== "_" && options !== "init") {
            // If the first parameter is a string and it doesn't start
            // with an underscore or "contains" the `init`-function,
            // treat this as a call to a public method.
            // Cache the method call to make it possible to return a value
            var returns;
            this.each(function() {
                var instance = $.data(this, "plugin_" + pluginName);
                // Tests that there's already a plugin-instance
                // and checks that the requested public method exists
                if (instance instanceof Plugin && typeof instance[options] === "function") {
                    // Call the method of our plugin instance,
                    // and pass it the supplied arguments.
                    returns = instance[options].apply(instance, Array.prototype.slice.call(args, 1));
                }
                // Allow instances to be destroyed via the 'destroy' method
                if (options === "destroy") {
                    $.data(this, "plugin_" + pluginName, null);
                }
            });
            // If the earlier cached method gives a value back return the value,
            // otherwise return this to preserve chainability.
            return returns !== undefined ? returns : this;
        }
    };
    /********************
 *  STATIC METHODS
 ********************/
    // get the country data object
    $.fn[pluginName].getCountryData = function() {
        return allCountries;
    };
    // set the country data object
    $.fn[pluginName].setCountryData = function(obj) {
        allCountries = obj;
    };
   
    var allCountries =[[ "Afghanistan","af_ctry","93" ], [ "Albania","al_ctry","355" ], [ "Algeria","dz_ctry","213" ], [ "American Samoa","as_ctry","1-684" ], [ "Andorra","ad_ctry","376" ], [ "Angola","ao_ctry","244" ], [ "Anguilla","ai_ctry","1-264" ], [ "Antarctica","aq_ctry","672" ], [ "Antigua And Barbuda","ag_ctry","1-268" ], [ "Argentina","ar_ctry","54" ], [ "Armenia","am_ctry","374" ], [ "Aruba","aw_ctry","297" ], [ "Australia","au_ctry","61" ], [ "Austria","at_ctry","43" ], [ "Azerbaijan","az_ctry","994" ], [ "Bahamas","bs_ctry","1-242" ], [ "Bahrain","bh_ctry","973" ], [ "Bangladesh","bd_ctry","880" ], [ "Barbados","bb_ctry","1-246" ], [ "Belarus","by_ctry","375" ], [ "Belgium","be_ctry","32" ], [ "Belize","bz_ctry","501" ], [ "Benin","bj_ctry","229" ], [ "Bermuda","bm_ctry","1-441" ], [ "Bhutan","bt_ctry","975" ], [ "Bolivia","bo_ctry","591" ], [ "Bosnia And Herzegovina","ba_ctry","387" ], [ "Botswana","bw_ctry","267" ], [ "Bouvet Island","bv_ctry","47" ], [ "Brazil","br_ctry","55" ], [ "British Indian Ocean Territory","io_ctry","246" ], [ "Brunei","bn_ctry","673" ], [ "Bulgaria","bg_ctry","359" ], [ "Burkina Faso","bf_ctry","226" ], [ "Burundi","bi_ctry","257" ], [ "Cambodia","kh_ctry","855" ], [ "Cameroon","cm_ctry","237" ], [ "Canada","ca_ctry","1" ], [ "Cape Verde","cv_ctry","238" ], [ "Cayman Islands","ky_ctry","1-345" ], [ "Central African Republic","cf_ctry","236" ], [ "Chad","td_ctry","235" ], [ "Chile","cl_ctry","56" ], [ "China","cn_ctry","86" ], [ "China (Hong Kong S.A.R.)","hk_ctry","852" ], [ "China (Macau S.A.R.)","mo_ctry","853" ], [ "Christmas Islands","cx_ctry","61" ], [ "Cocos Islands","cc_ctry","891" ], [ "Colombia","co_ctry","57" ], [ "Comoros","km_ctry","269" ], [ "Congo","cg_ctry","242" ], [ "Cook Islands","ck_ctry","682" ], [ "Costa Rica","cr_ctry","506" ], [ "Cote D Ivoire","ci_ctry","225" ], [ "Croatia","hr_ctry","385" ], [ "Cuba","cu_ctry","53" ], [ "Cyprus","cy_ctry","357" ], [ "Czech Republic","cz_ctry","420" ], [ "Democractic Republic Of Congo","cd_ctry","243" ], [ "Denmark","dk_ctry","45" ], [ "Djibouti","dj_ctry","253" ], [ "Dominica","dm_ctry","1-767" ], [ "Dominican Republic","do_ctry","1-809" ], [ "East Timor","tl_ctry","670" ], [ "Ecuador","ec_ctry","593" ], [ "Egypt","eg_ctry","20" ], [ "El Salvador","sv_ctry","503" ], [ "Equatorial Guinea","gq_ctry","240" ], [ "Eritrea","er_ctry","291" ], [ "Estonia","ee_ctry","372" ], [ "Ethiopia","et_ctry","251" ], [ "Falkland Islands","fk_ctry","500" ], [ "Faroe Islands","fo_ctry","298" ], [ "Fiji Islands","fj_ctry","679" ], [ "Finland","fi_ctry","358" ], [ "France","fr_ctry","33" ], [ "French Guiana","gf_ctry","594" ], [ "French Polynesia","pf_ctry","689" ], [ "French Southern Territories","tf_ctry","262" ], [ "Gabon","ga_ctry","241" ], [ "Georgia","ge_ctry","995" ], [ "Germany","de_ctry","49" ], [ "Ghana","gh_ctry","233" ], [ "Gibraltar","gi_ctry","350" ], [ "Greece","gr_ctry","30" ], [ "Greenland","gl_ctry","299" ], [ "Grenada","gd_ctry","1-473" ], [ "Guadeloupe","gp_ctry","590" ], [ "Guam","gu_ctry","1-671" ], [ "Guatemala","gt_ctry","502" ], [ "Guinea","gn_ctry","224" ], [ "Guinea-Bissau","gw_ctry","245" ], [ "Guyana","gy_ctry","592" ], [ "Haiti","ht_ctry","509" ], [ "Heard And Mcdonald Islands","hm_ctry","672" ], [ "Holy See","va_ctry","379" ], [ "Honduras","hn_ctry","504" ], [ "Hungary","hu_ctry","36" ], [ "Iceland","is_ctry","354" ], [ "India","in_ctry","91" ], [ "Indonesia","id_ctry","62" ], [ "Iran","ir_ctry","98" ], [ "Iraq","iq_ctry","964" ], [ "Ireland","ie_ctry","353" ], [ "Israel","il_ctry","972" ], [ "Italy","it_ctry","39" ], [ "Jamaica","jm_ctry","1-876" ], [ "Japan","jp_ctry","81" ], [ "Jordan","jo_ctry","962" ], [ "Kazakhstan","kz_ctry","7" ], [ "Kenya","ke_ctry","254" ], [ "Kiribati","ki_ctry","686" ], [ "Korea","kr_ctry","82" ], [ "Korea, North","kp_ctry","850" ], [ "Kuwait","kw_ctry","965" ], [ "Kyrgyzstan","kg_ctry","996" ], [ "Lao People's Democratic Republic","la_ctry","856" ], [ "Latvia","lv_ctry","371" ], [ "Lebanon","lb_ctry","961" ], [ "Lesotho","ls_ctry","266" ], [ "Liberia","lr_ctry","231" ], [ "Libya","ly_ctry","218" ], [ "Liechtenstein","li_ctry","423" ], [ "Lithuania","lt_ctry","370" ], [ "Luxembourg","lu_ctry","352" ], [ "Macedonia","mk_ctry","389" ], [ "Madagascar","mg_ctry","261" ], [ "Malawi","mw_ctry","265" ], [ "Malaysia","my_ctry","60" ], [ "Maldives","mv_ctry","960" ], [ "Mali","ml_ctry","223" ], [ "Malta","mt_ctry","356" ], [ "Marshall Islands","mh_ctry","692" ], [ "Martinique","mq_ctry","596" ], [ "Mauritania","mr_ctry","222" ], [ "Mauritius","mu_ctry","230" ], [ "Mayotte","yt_ctry","269" ], [ "Mexico","mx_ctry","52" ], [ "Micronesia","fm_ctry","691" ], [ "Moldova","md_ctry","373" ], [ "Monaco","mc_ctry","377" ], [ "Mongolia","mn_ctry","976" ], [ "Montenegro","me_ctry","382" ], [ "Montserrat","ms_ctry","1-664" ], [ "Morocco","ma_ctry","212" ], [ "Mozambique","mz_ctry","258" ], [ "Myanmar","mm_ctry","95" ], [ "Namibia","na_ctry","264" ], [ "Nauru","nr_ctry","674" ], [ "Nepal","np_ctry","977" ], [ "Netherlands Antilles","an_ctry","599" ], [ "New Caledonia","nc_ctry","687" ], [ "New Zealand","nz_ctry","64" ], [ "Nicaragua","ni_ctry","505" ], [ "Niger","ne_ctry","227" ], [ "Nigeria","ng_ctry","234" ], [ "Niue","nu_ctry","683" ], [ "Norfolk Island","nf_ctry","672" ], [ "Northern Mariana Islands","mp_ctry","1-670" ], [ "Norway","no_ctry","47" ], [ "Oman","om_ctry","968" ], [ "Pakistan","pk_ctry","92" ], [ "Palau","pw_ctry","680" ], [ "Palestinian National Authority","ps_ctry","970" ], [ "Panama","pa_ctry","507" ], [ "Papua New Guinea","pg_ctry","675" ], [ "Paraguay","py_ctry","595" ], [ "Peru","pe_ctry","51" ], [ "Philippines","ph_ctry","63" ], [ "Pitcairn Island","pn_ctry","872" ], [ "Poland","pl_ctry","48" ], [ "Portugal","pt_ctry","351" ], [ "Puerto Rico","pr_ctry","1" ], [ "Qatar","qa_ctry","974" ], [ "Reunion","re_ctry","262" ], [ "Romania","ro_ctry","40" ], [ "Russia","ru_ctry","7" ], [ "Rwanda","rw_ctry","250" ], [ "Saint Helena","sh_ctry","290" ], [ "Saint Kitts And Nevis","kn_ctry","1-869" ], [ "Saint Lucia","lc_ctry","1-758" ], [ "Saint Pierre And Miquelon","pm_ctry","508" ], [ "Saint Vincent And The Grenadin","vc_ctry","1-784" ], [ "Samoa","ws_ctry","685" ], [ "San Marino","sm_ctry","378" ], [ "Sao Tome And Principe","st_ctry","239" ], [ "Saudi Arabia","sa_ctry","966" ], [ "Senegal","sn_ctry","221" ], [ "Serbia","rs_ctry","381" ], [ "Serbia And Montenegro","cs_ctry","381" ], [ "Seychelles","sc_ctry","248" ], [ "Sierra Leone","sl_ctry","232" ], [ "Singapore","sg_ctry","65" ], [ "Slovakia","sk_ctry","421" ], [ "Slovenia","si_ctry","386" ], [ "Solomon Islands","sb_ctry","677" ], [ "Somalia","so_ctry","252" ], [ "South Africa","za_ctry","27" ], [ "South Georgia","gs_ctry","995" ], [ "South Sudan","ss_ctry","211" ], [ "Spain","es_ctry","34" ], [ "Sri Lanka","lk_ctry","94" ], [ "Sudan","sd_ctry","249" ], [ "Suriname","sr_ctry","597" ], [ "Svalbard And Jan Mayen Islands","sj_ctry","47" ], [ "Swaziland","sz_ctry","268" ], [ "Sweden","se_ctry","46" ], [ "Switzerland","ch_ctry","41" ], [ "Syria","sy_ctry","963" ], [ "Taiwan","tw_ctry","886" ], [ "Tajikistan","tj_ctry","992" ], [ "Tanzania","tz_ctry","255" ], [ "Thailand","th_ctry","66" ], [ "The Gambia","gm_ctry","220" ], [ "The Netherlands","nl_ctry","31" ], [ "Togo","tg_ctry","228" ], [ "Tokelau","tk_ctry","690" ], [ "Tonga","to_ctry","676" ], [ "Trinidad And Tobago","tt_ctry","1-868" ], [ "Tunisia","tn_ctry","216" ], [ "Turkey","tr_ctry","90" ], [ "Turkmenistan","tm_ctry","993" ], [ "Turks And Caicos Islands","tc_ctry","1-649" ], [ "Tuvalu","tv_ctry","688" ], [ "Uganda","ug_ctry","256" ], [ "Ukraine","ua_ctry","380" ], [ "United Arab Emirates","ae_ctry","971" ], [ "United Kingdom","uk_ctry","44" ], [ "United States Minor Outlying I","um_ctry","1" ], [ "United States Of America","us_ctry","1" ], [ "Uruguay","uy_ctry","598" ], [ "Uzbekistan","uz_ctry","998" ], [ "Vanuatu","vu_ctry","678" ], [ "Venezuela","ve_ctry","58" ], [ "Vietnam","vn_ctry","84" ], [ "Virgin Islands (British)","vg_ctry","1-284" ], [ "Virgin Islands (Us)","vi_ctry","1-340" ], [ "Wallis And Futuna Islands","wf_ctry","681" ], [ "Western Sahara","eh_ctry","212" ], [ "Yemen","ye_ctry","967" ], [ "Yugoslavia","yu_ctry","38" ], [ "Zambia","zm_ctry","260" ], [ "Zimbabwe","zw_ctry","263" ]];
     for (var i = 0; i < allCountries.length; i++) {
        var c = allCountries[i];
        allCountries[i] = {
            name: c[0],
            iso2: c[1],
            dialCode: c[2],
            priority: c[3] || 0,
            areaCodes: c[4] || null
        };
    }
});
function sync_country_flag(isd,iso,cname,countryCode){
    if(countryCode==undefined){ countryCode=iso.toLowerCase()+"_ctry"; }
    $('.cnty_isd').attr("placeholder",isd).val(isd);
    $('.selected-flag .flag_ctry').attr("class","flag_ctry " + countryCode);
    $('.cnty_iso').val(iso.toUpperCase());
    $('.cnty_name').val(cname);
    if(typeof(changeflag) !="undefined" &&  changeflag==1)
    {if(typeof(onchangefalg) != "undefined"){
    onchangefalg();
      }
    if(document.getElementById("mobile-number_pop")!=null)
    jQuery('#mobile-number_pop').trigger("change"); 
    } 
       if(typeof(document.footerprd_dataform) != "undefined")
    open_email1();   
    }         
    var Imesh_string = "", ImeshObject = {};
    function new_loginservice() {
        var keys = ["fn", "ln", "em", "phcc", "iso", "mb1", "pct", "ctid", "glid", "cd", "cmid", "utyp", "ev", "uv", "usts", "admln", "admsales", "pwl", "sessionKey"];
        $.ajax({
            type: "GET",
            url: "/cgi/getImesh.php",
            success: function(result) {
                if (result !== "") {
                    Imesh_string = result;
                    for (var i = 0; i < keys.length; i++) {
                        ImeshObject[keys[i]] = Imesh_string[i] === "1" ? 1 : 0;
                    }
                    // console.log("ImeshObject populated:", ImeshObject);
                    console.log("===suraj===");
                    OnImeshObjectReady();
                } else {
                    console.error("Empty result received.");
                }
            },
            error: function(jqXHR, textStatus, errorThrown) {
                console.error("AJAX request failed:", textStatus, errorThrown);
                if (jqXHR.status === 0) {
                    console.error("Not connected. Verify Network.");
                } else if (jqXHR.status == 404) {
                    console.error("Requested page not found [404].");
                } else if (jqXHR.status == 500) {
                    console.error("Internal Server Error [500].");
                } else if (textStatus === "parsererror") {
                    console.error("Requested JSON parse failed.");
                } else if (textStatus === "timeout") {
                    console.error("Time out error.");
                } else if (textStatus === "abort") {
                    console.error("AJAX request aborted.");
                } else {
                    console.error("Uncaught Error:", jqXHR.responseText);
                }
            }
        });
    }
    // console.log("Calling session service wrapper");
    // new_loginservice();

function getCartCookie(Name)
{
    var search = Name + "=";
    if (document.cookie.length > 0)
    { /* if there are any cookies*/
        offset = document.cookie.indexOf(search);
        if (offset != -1)
        { /* if cookie exists*/
            offset += search.length;
            /* set index of beginning of value*/
            end = document.cookie.indexOf(";", offset);
            /* set index of end of cookie value*/
            if (end == -1) end = document.cookie.length;
            return unescape(document.cookie.substring(offset, end));
        }
    }

    return "";
};

function validate_bind_zoom_test(){
    if(typeof jQuery != undefined){
    
        var valid = true;
        var msg = "";
        $('.validate').each(function(){
            if($(this).hasClass('Desc_err')){
                var str=$('#Description_field').val();
                str = str.replace(/\s/g, '')
                if(str ==0)
                {
                valid = false;
                msg = 'Kindly describe your requirement.';
                }
            }
            if($('#fullname').hasClass('mandate') && $('#fullname').val() != ""){
//              valid = false;
//              msg = $(this).attr('placeholder')+' field cannot be left blank.';
            if(!(/^[A-Za-z][A-Za-z. ]{0,42}$|^[A-Za-z]\*{3}$/.test($('#fullname').val()))){
                valid = false;
                msg = msg=="" ? 'Please enter your Name.':msg;
            }
            }
            if($('#S_email').hasClass('email_val')&& $('#S_email').val() != "")
            {
            if( !(/^[A-Za-z0-9][A-Za-z0-9*_.-]*[A-Za-z0-9*]@[A-Za-z0-9*]+([.-]?[A-Za-z0-9*]+)*\.[A-Za-z]{2,6}(.[A-Za-z]{0,4})?$/.test($('#S_email').val()))){
                valid = false;
                msg = msg=="" ? 'Enter valid email.':msg;
            }
            }
            if($(this).hasClass('mobile_val') ){
                if(document.getElementById('txtCountry1').value == "IN"){
                    document.dataform.S_mobile.value = document.dataform.S_mobile.value.replace(/^0+/, "");
                }   
                var mobile_valid = $('#txtCountry1').val() == "IN" ? (/^(?![2-5])(\d{10}|\d{3}\*{5}\d{2})$/.test($('#S_mobile').val())): (/^[0-9][0-9\ \-]+[0-9]+$/.test($('#S_mobile').val()))
                var msg_mob = $('#txtCountry1').val() == "IN" ? "Please enter valid 10 digit mobile number." : "Enter your mobile number.";
                if(!mobile_valid){
                    valid = false;
                    msg = msg=='' ? msg_mob : msg;
                }
            }
            if($('#txtCountry1').val() != "IN")
            {
                if(document.dataform.S_mobile.value != "" )
                {
                if($('#S_email').hasClass('email_val')&& $('#S_email').val() == "")
                {
                valid = false;
                msg = msg=="" ? 'Enter your email id.':msg;
                }
                }
            }
            if(!valid){
                $(this).focus();
                return false;
            }
        });
        if(!valid){
            alert(msg);
        return false;
        }
    /* prepare product detail to send */
        var prd ='';
        if((cookie = getCartCookie("CART_SESSION")) > "")
        {
            var myCart = eval("(" + cookie + ")");
            var p = myCart[0];
            var itemsArr = myCart[0];
            var item_id_code = "";
            if(itemsArr.length >0)
            {
            var cart_details='\n==========================================\n';
            for(i=0; i< itemsArr.length; i++)
            {
                item_id_code = itemsArr[i].item_code == "" ? "" : '('+itemsArr[i].item_code+')';
                var prd = '('+(i+1)+') '+unescape(itemsArr[i].item_name)+' '+item_id_code+' ';
                var qty = itemsArr[i].item_quantity;
                if(qty)
                {
                prd = prd;
                }
                cart_details = cart_details+prd+'\n';
            }
            cart_details=cart_details+'==========================================\n';
            document.getElementById('cart_details').value = cart_details;
            }
            if(prd == '')
            {
                document.getElementById('cart_details').value = '';
            }
            else
            {
                document.getElementById('cart_details').value = cart_details;
            }
        }
    }
    if(typeof im_setGlobalCookie_od == "function"){
        im_setGlobalCookie_od('ImeshVisitor', im_makeCookie('dataform',customElementNamesHash));
    }
    check_cart();
    return true;
};

/* enquiry validations start*/
function validate_bind_zoom(){
    if(typeof jQuery != undefined){
    
        var valid = true;
        var msg = "";
        $('.validate').each(function(){
            if($(this).hasClass('Desc_err')){
                var str=$('#Description_field').val();
                str = str.replace(/\s/g, '')
                if(str ==0)
                {
                valid = false;
                msg = 'Kindly describe your requirement.';
                }
            }
            if($('#fullname').hasClass('mandate') && $('#fullname').val() != ""){
//              valid = false;
//              msg = $(this).attr('placeholder')+' field cannot be left blank.';
            if(!(/^[A-Za-z][A-Za-z. ]{0,42}$|^[A-Za-z]\*{3}$/.test($('#fullname').val()))){
                valid = false;
                msg = msg=="" ? 'Please enter your Name.':msg;
            }
            }
            if($('#txtCountry1').val() != "IN")
            {
                if($(this).hasClass('email_val')&& $(this).val() == "")
                {
                valid = false;
                msg = msg=="" ? 'Enter your email id.':msg;
                }
            }
            if($('#S_email').hasClass('email_val')&& $('#S_email').val() != "")
            {
            if( !(/^[A-Za-z0-9][A-Za-z0-9*_.-]*[A-Za-z0-9*]@[A-Za-z0-9*]+([.-]?[A-Za-z0-9*]+)*\.[A-Za-z]{2,6}(.[A-Za-z]{0,4})?$/.test($('#S_email').val()))){
                valid = false;
                msg = msg=="" ? 'Enter valid email.':msg;
            }
            }
            if($(this).hasClass('mobile_val') ){
                if(document.getElementById('txtCountry1').value == "IN"){
                    document.dataform.S_mobile.value = document.dataform.S_mobile.value.replace(/^0+/, "");
                }   
                var mobile_valid = $('#txtCountry1').val() == "IN" ? (/^(?![2-5])(\d{10}|\d{3}\*{5}\d{2})$/.test($(this).val())): (/^[0-9][0-9\ \-]+[0-9]+$/.test($(this).val()))
                var msg_mob = $('#txtCountry1').val() == "IN" ? "Please enter valid 10 digit mobile number." : "Enter your mobile number.";
                if(!mobile_valid){
                    valid = false;
                    msg = msg=='' ? msg_mob : msg;
                }
            }
            if(!valid){
                $(this).focus();
                return false;
            }
        });
        if(!valid){
            alert(msg);
        return false;
        }
    /* prepare product detail to send */
        var prd ='';
        if((cookie = getCartCookie("CART_SESSION")) > "")
        {
            var myCart = eval("(" + cookie + ")");
            var p = myCart[0];
            var itemsArr = myCart[0];
            var item_id_code = "";
            if(itemsArr.length >0)
            {
            var cart_details='\n==========================================\n';
            for(i=0; i< itemsArr.length; i++)
            {
                item_id_code = itemsArr[i].item_code == "" ? "" : '('+itemsArr[i].item_code+')';
                var prd = '('+(i+1)+') '+unescape(itemsArr[i].item_name)+' '+item_id_code+' ';
                var qty = itemsArr[i].item_quantity;
                if(qty)
                {
                prd = prd;
                }
                cart_details = cart_details+prd+'\n';
            }
            cart_details=cart_details+'==========================================\n';
            document.getElementById('cart_details').value = cart_details;
            }
            if(prd == '')
            {
                document.getElementById('cart_details').value = '';
            }
            else
            {
                document.getElementById('cart_details').value = cart_details;
            }
        }
    }
    if(typeof im_setGlobalCookie_od == "function"){
        im_setGlobalCookie_od('ImeshVisitor', im_makeCookie('dataform',customElementNamesHash));
    }
    check_cart();
    return true;
};

function check_Email_focus(FieldName) {
if(FieldName.value == 'Email:'  )
{
FieldName.value = '';
FieldName.className='txtf';
}
else
{
FieldName.className='txtf';
}
};
function check_Email_foreign_focus(FieldName) {
if(FieldName.value == 'Email:'  )
{
FieldName.value = '';
FieldName.className='txtf';
}
else
{
FieldName.className='txtf';
}
};
function check_Fullname_focus(FieldName) {
if(FieldName.value == 'Name:' )
{
FieldName.value = '';
FieldName.className='txtf_n';
}
else
{
FieldName.className='txtf_n';
}
};
function check_S_country1_focus(FieldName) {
if(FieldName.value == 'Country:' )
{
FieldName.value = '';
FieldName.className='txtf_c';
}
else
{
FieldName.className='txtf_c';
}
};
function check_Mobile_focus(FieldName) {
if(FieldName.value == 'Mobile:' )
{
FieldName.value = '';
FieldName.className='txtf_m';
}
else
{
FieldName.className='txtf_m';
}
};
function check_Mobile_focus_new(FieldName) {
if(FieldName.value == 'Mobile:' )
{
FieldName.value = '';
}
};
function check_Description()
{
document.dataform_popup_cws.Description.value = document.dataform_popup_cws.Description.value.replace(/^\s+|\s+$/g,"");
if(document.dataform_popup_cws.Description.value == "")
{
document.getElementById("d1").style.display="block";
document.getElementById("d1").innerHTML='Kindly Describe Your Requirement.';
return false;
}
else
{
document.getElementById("d1").style.display="none";
}
return true;
};
function check_Email()
{
    if(document.getElementById('S_email').style.display=="none")
    {
    return true;
    }
document.dataform_popup_cws.S_email.value = document.dataform_popup_cws.S_email.value.replace(/^\s+|\s+$/g,"");
var x=document.dataform_popup_cws.S_email.value;
if (x==null || x=="" || x== "Email:"){
document.getElementById("e1").style.display="block";
document.getElementById("e1").innerHTML='Please enter your email.';
document.getElementById("S_email").value="";

return false;
}
else if (!(/^[A-Za-z0-9][A-Za-z0-9*_.-]*[A-Za-z0-9*]@[A-Za-z0-9*]+([.-]?[A-Za-z0-9*]+)*\.[A-Za-z]{2,6}(.[A-Za-z]{0,4})?$/.test(document.dataform_popup_cws.S_email.value))){
document.getElementById("e1").style.display="block";
if(document.dataform_popup_cws.S_email.value == "Email:"){
document.getElementById("e1").innerHTML=='Please enter your email.'
document.getElementById("S_email").value="";
}
else
{

document.getElementById("e1").innerHTML='Please enter valid email.';}
return false;
}
else
{
document.getElementById("e1").style.display="none";
}
return true;
};
function check_Email_foreign()
{
if(document.getElementById('email_display').style.display=="none")
{
return true;
}
else
{
document.getElementById("S_email_foreign").value  = document.getElementById("S_email_foreign").value.replace(/^\s+|\s+$/g,"");
/*document.dataform_popup_cws.S_email.value = document.dataform_popup_cws.S_email.value.replace(/^\s+|\s+$/g,"");*/
var x=document.getElementById("S_email_foreign").value;
if (x==null || x=="" || x== "Email:"){
document.getElementById("e1_foreign").style.display="block";
document.getElementById("e1_foreign").innerHTML='Please enter your email.';
document.getElementById("S_email_foreign").value="";

return false;
}
else if (!(/^[A-Za-z0-9][A-Za-z0-9*_.-]*[A-Za-z0-9*]@[A-Za-z0-9*]+([.-]?[A-Za-z0-9*]+)*\.[A-Za-z]{2,6}(.[A-Za-z]{0,4})?$/.test(x))){

document.getElementById("e1_foreign").style.display="block";
if(x == "Email:"){

document.getElementById("e1_foreign").innerHTML=='Please enter your email.'
document.getElementById("S_email_foreign").value="";
}
else
{
document.getElementById("e1_foreign").innerHTML='Please enter valid email.';}
return false;
}
else
{
document.getElementById("e1_foreign").style.display="none";
}
return true;
}
};

//Validate the user name
function check_Fullname() {
    document.getElementById("fullname").value = document.getElementById("fullname").value.replace(/^\s+|\s+$/g,"");
    if(document.getElementById("fullname").value == "") {
        document.getElementById("f1").innerHTML='Please enter your name.';
        document.getElementById("f1").style.display="block";
        return false;
    } else if(!(/^[A-Za-z][A-Za-z. ]{0,42}$|^[A-Za-z]\*{3}$/.test(document.getElementById("fullname").value))) { 
        document.getElementById("f1").style.display="block";
        if(document.getElementById("fullname").value == "Name:"){
            document.getElementById("f1").innerHTML=='Please enter your name.'
            document.getElementById("fullname").value="";
        } else {
            document.getElementById("f1").innerHTML='Please enter valid name.';
        }
        return false;
    } else {
        document.getElementById("f1").style.display="none";
    }
    return true;
}
//Validate user name function ends here

function check_Country()
{
if(!cntFlg) 
{
document.getElementById("c1").style.display="block";
document.getElementById("c1").innerHTML='Please enter valid country.';
return false;
}
else if(document.getElementById('S_country').value == "" ){
document.getElementById("c1").style.display="block";
document.getElementById("c1").innerHTML='Please enter your country.';
return false;
}
else
{
document.getElementById("c1").style.display="none";
}
return true;
};

function check_Mobile()
{
document.dataform_popup_cws.S_mobile.value = document.dataform_popup_cws.S_mobile.value.replace(/^\s+|\s+$/g,"");
document.dataform_popup_cws.S_mobile.value = document.dataform_popup_cws.S_mobile.value.replace(/^0+/, "");
var mobile_valid = document.getElementById("txtCountry1").value == "IN" ? (/^(?![2-5])(\d{10}|\d{3}\*{5}\d{2})$/.test(document.dataform_popup_cws.S_mobile.value)): (/^(?![2-5])(\d{10}|\d{3}\*{5}\d{2})$/.test(document.dataform_popup_cws.S_mobile.value));
if(document.dataform_popup_cws.S_mobile.value == "Mobile:")
{
document.getElementById("m1").style.display="block";
document.getElementById("m1").innerHTML='Please enter your phone number';
return false;
}
else if(document.dataform_popup_cws.S_mobile.value == ""){
document.getElementById("S_mobile2").value="Mobile:";
document.getElementById("m1").style.display="block";
document.getElementById("m1").innerHTML='Please enter your phone number';
return false;
}
else if(!mobile_valid ){
document.getElementById("m1").style.display="block";
document.getElementById("m1").innerHTML='Please enter valid phone number';
return false;
}
else
{
document.getElementById("m1").style.display="none";
}
return true;
};


var submitQuery  = 0;

// function hideform(){
// document.getElementById('dataform_alert_display').style.display="none";
// document.getElementById('dataform_alert').style.display="none";
// document.getElementsByClassName("nicemodal-overlay")[0].style.display="none";
// location.reload();
// }
function check_cart()
{
    var myCart;

    if((cookie = getCartCookie("CART_SESSION")) > "")   {
        myCart = eval("(" + cookie + ")");

        var itemsArr = myCart[0];
        itemsArr.splice(0,itemsArr.length);//Empty array

        var myCartJSON = !(window.JSON)?myCart.toJSONString():JSON.stringify(myCart);
        setCartCookie("CART_SESSION",myCartJSON);
    }
    //do nothing as no cart found
    return true;
}
/* enquiry validations end*/

/************************SMS Validations START*************************************/
/* new functions for mdc and not me starts here*/
function getCartCookie(Name)
{
    var search = Name + "=";
    if (document.cookie.length > 0)
    { /* if there are any cookies*/
        offset = document.cookie.indexOf(search);
        if (offset != -1)
        { /* if cookie exists*/
            offset += search.length;
            /* set index of beginning of value*/
            end = document.cookie.indexOf(";", offset);
            /* set index of end of cookie value*/
            if (end == -1) end = document.cookie.length;
            return unescape(document.cookie.substring(offset, end));
        }
    }

    return "";
};
function getparamVal1(cookieStr, key)
{
    if( cookieStr > "")
    {
        var val = "|"+cookieStr+"|";
        var pattern = new RegExp(".*?\\|"+key+"=([^|]*).*|.*");
        return val.replace(pattern, "$1");
    }
    else
    {
        return "";
    }
};
function cookieread()
{
var newVar ='';
var commavar = '';
if((cookie1 = getCartCookie("iploc")) > ""){
        // if(getparamVal1(cookie1, "fn") != "" )
        // {
        //     newVar = newVar +' '+ getparamVal1(cookie1, "fn");
        //     commavar = ', ';
        // }
        // if(getparamVal1(cookie1, "ln") != "" )
        // {
        //     newVar = newVar +' '+ getparamVal1(cookie1, "ln");
        //     commavar = ', ';
        // }
        // if ( getparamVal1(cookie1, "cn") != "" )
        // {
        //     newVar = newVar + commavar + getparamVal1(cookie1, "cn") + '<BR>';
        // }
        // else
        // {
        //     newVar = newVar + '<br>';
        // }
        if(ImeshObject.mb1 != 0 )
        {
            if (getparamVal1(cookie1, "gcode") != "" )
            {
                    newVar = newVar + getparamVal1(cookie1, "phcc") + '-';
            }
            // newVar = newVar + getparamVal1(cookie1, "mb1")+ '<BR>';
        }
        if(getparamVal1(cookie1, "gcniso") != "" )
        {
                  if(typeof(document.side_zoom_dataform) != "undefined"){
             document.side_zoom_dataform.country_iso.value=getparamVal1(cookie1, "gcniso");
          }
                   if(typeof(document.zoom_dataform) != "undefined"){
             document.zoom_dataform.country_iso.value=getparamVal1(cookie1, "gcniso");
          }
           if(typeof(document.dataform) != "undefined"){
             document.dataform.country_iso.value=getparamVal1(cookie1, "gcniso");
          }
           if(typeof(document.footerprd_dataform) != "undefined"){
             document.footerprd_dataform.country_iso.value=getparamVal1(cookie1, "gcniso");
          }
        }
        // if(getparamVal1(cookie1, "em") != "" )
        // {
        //         newVar = newVar + '<span class="wrdb db_qc">' + getparamVal1(cookie1, "em") + '</span>';
        // }
if((typeof(document.zoom_dataform) != "undefined") || ((typeof(document.dataform)) != "undefined"))
{
document.getElementById('formhide').style.display="none";
document.getElementById('mdccookie_details').style.display="block";
document.getElementById('mdccookieform').innerHTML=newVar;
}
if(typeof(document.side_zoom_dataform) != "undefined")
{
document.getElementById('formhide1').style.display="none";
document.getElementById('mdccookie_details1').style.display="block";
document.getElementById('mdccookieform1').innerHTML=newVar;
}
if(typeof(document.zoom_dataform_sms) != "undefined")
{
document.getElementById('formhide_sms').style.display="none";
document.getElementById('mdccookie_details_sms').style.display="block";
document.getElementById('mdccookieform_sms').innerHTML=newVar;
}
if(typeof(document.dataform_getcall) != "undefined")
{
document.getElementById('formhide_gc').style.display="none";
document.getElementById('mdccookie_details_gc').style.display="block";
document.getElementById('mdccookieform_gc').innerHTML=newVar;
}


if(typeof(document.footerprd_dataform) != "undefined")
{document.getElementById('footerprd_hide').style.display="none";
document.getElementById('mdccookie_details_footerprd').style.display="block";
document.getElementById('mdccookieform_footerprd').innerHTML=newVar;
// document.footerprd_dataform.S_email.className='bdr2_p m41_p hi3_p icon_ff icon2_ff  icon0_ff icon_datauri validate_footerprd req_footerprd email_val_footerprd';
}
}
}
function deleteCookie(name) {if(im_readCookie("v4iilex") != ""){
$.post("cgi/autostatic_enquiry.html",{"signout":"signout"},  function( data ) {
    if(data == "signout"){document.cookie = name + "=;expires=;domain=.indiamart.com;path=/;";}
});
}else{
document.cookie = name + "=;expires=;domain=.indiamart.com;path=/;";}
}
function clear_mdccookie(formname1)
{
formname=formname1;
if((typeof(document.zoom_dataform) != "undefined") || ((typeof(document.dataform)) != "undefined"))
{
document.getElementById('formhide').style.display="block";
document.getElementById('mdccookie_details').style.display="none";
document.getElementById('mdccookieform').innerHTML="";
}
if(typeof(document.side_zoom_dataform) != "undefined")
{
document.getElementById('formhide1').style.display="block";
document.getElementById('mdccookie_details1').style.display="none";
document.getElementById('mdccookieform1').innerHTML="";
}
if(typeof(document.footerprd_dataform) != "undefined")
{
document.getElementById('footerprd_hide').style.display="block";
document.getElementById('mdccookie_details_footerprd').style.display="none";
document.getElementById('mdccookieform_footerprd').innerHTML="";
}
if(typeof(document.zoom_dataform_sms) != "undefined")
{
document.getElementById('formhide_sms').style.display="block";
document.getElementById('mdccookie_details_sms').style.display="none";
document.getElementById('mdccookieform_sms').innerHTML="";
}
if(typeof(document.dataform_getcall) != "undefined")
{
document.getElementById('formhide_gc').style.display="block";
document.getElementById('mdccookie_details_gc').style.display="none";
document.getElementById('mdccookieform_gc').innerHTML="";
}

deleteCookie('ImeshVisitor');
if(formname == "enquiry")
{
if ((typeof(document.dataform)) != "undefined" )
{
document.dataform.S_email.value="Enter your email:";
document.dataform.S_email.className='bdr2_p bg10_p m41_p hi2_p icon3_p icon_datauri icon4_p validate req email_val c11_p';
document.dataform.S_cmobile.value="";
document.dataform.S_name.value="";
document.dataform.S_lname.value="";
document.dataform.S_organization.value="";
document.dataform.S_glusr_id.value="";
document.zoom_dataform_sms.S_mobile.value="Enter your mobile:";
document.zoom_dataform_sms.fullname.value="Enter your name:";
document.zoom_dataform_sms.S_name.value="";
document.zoom_dataform_sms.S_lname.value="";
document.zoom_dataform_sms.S_organization.value="";
document.zoom_dataform_sms.S_glusr_id.value="";
document.zoom_dataform_sms.S_mobile.className='bg12_p bdr2_p  validate_smspopup req_smspopup mobile_val_smspopup c11_p';
document.zoom_dataform_sms.fullname.className='bdr2_p m2_p s_icon9_p s_icon5_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms c11_p';
}
}
else
{
if( ((typeof(document.zoom_dataform)) != "undefined" ) || ((typeof(document.side_zoom_dataform)) != "undefined") ||  ((typeof(document.footerprd_dataform)) != "undefined") || ((typeof(document.zoom_dataform_sms)) != "undefined") ||  ((typeof(document.dataform)) != "undefined") || ((typeof(document.zoom_dataform_sms)) != "undefined") || ((typeof(document.dataform_getcall)) != "undefined") )
{
if((typeof(document.zoom_dataform)) != "undefined")
{
document.zoom_dataform.S_name.value="";
document.zoom_dataform.S_lname.value="";
document.zoom_dataform.S_glusr_id.value="";
document.zoom_dataform.S_organization.value="";
document.zoom_dataform.S_email.value ="Enter your email:";
document.zoom_dataform.S_email.className='bdr2_p bg10_p m41_p hi2_p icon9_p icon4_p validate_pop icon_datauri req_pop email_val_pop c11_p';
document.zoom_dataform.S_mobile.value="Enter your mobile:";
document.zoom_dataform.S_mobile.className='bdr2_p bg10_p ft5_p validate_pop req_pop mobile_val_pop cn2_p c11_p';
}
if((typeof(document.side_zoom_dataform)) != "undefined")
{
document.side_zoom_dataform.S_email.value="Enter your email:";
document.side_zoom_dataform.S_email.className='bdr2_p m41_p hi3_p icon11_p icon_datauri validate req email_val1 c11_p';
document.side_zoom_dataform.S_mobile.value="";
document.side_zoom_dataform.S_name.value="";
document.side_zoom_dataform.S_lname.value="";
document.side_zoom_dataform.S_glusr_id.value="";
document.side_zoom_dataform.S_organization.value="";
}
if((typeof(document.dataform)) != "undefined")
{
document.dataform.S_email.className='bdr2_p bg10_p m41_p hi2_p icon3_p icon_datauri icon4_p validate req email_val c11_p';
document.dataform.S_email.value="Enter your email:";
document.dataform.S_cmobile.value="";
document.dataform.S_name.value="";
document.dataform.S_lname.value="";
document.dataform.S_glusr_id.value="";
document.dataform.S_organization.value="";
}
if((typeof(document.footerprd_dataform)) != "undefined")
{
document.footerprd_dataform.S_mobile.className='bdr2_p bg10_p ft5_p validate_pop req_pop mobile_val_pop cn2_p c11_p fnt_p';
document.footerprd_dataform.S_mobile.value="Enter your mobile:";
document.footerprd_dataform.S_name.value="";
document.footerprd_dataform.S_lname.value="";
document.footerprd_dataform.fullname.value="Enter your name:";
document.footerprd_dataform.fullname.className='bdr9_frm m41_p icon_ff  icon3_ff icon0_ff icon_datauri fnt_p p1_p validate_footerprd req_footerprd chars_footerprd c11_p fl_p';
document.footerprd_dataform.S_organization.value="";
document.footerprd_dataform.S_glusr_id.value="";
document.footerprd_dataform.S_email.value="";
}
if((typeof(document.zoom_dataform_sms)) != "undefined")
{
document.zoom_dataform_sms.S_mobile.value="Enter your mobile:";
document.zoom_dataform_sms.fullname.value="Enter your name:";
document.zoom_dataform_sms.S_email.value="Enter your email:";
document.zoom_dataform_sms.S_name.value="";
document.zoom_dataform_sms.S_lname.value="";
document.zoom_dataform_sms.S_glusr_id.value="";
document.zoom_dataform_sms.S_organization.value="";
document.zoom_dataform_sms.S_mobile.className='bg12_p bdr2_p  validate_smspopup req_smspopup mobile_val_smspopup c11_p';
document.zoom_dataform_sms.fullname.className='bdr2_p m2_p s_icon9_p s_icon5_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms c11_p';
document.zoom_dataform_sms.S_email.className='bdr2_p m2_p s_icon9_p s_icon4_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms c11_p';
$('#Description_sms').trigger('focus');
}
if((typeof(document.dataform_getcall)) != "undefined")
{
document.dataform_getcall.S_mobile.value="Enter your mobile";
document.dataform_getcall.fullname.value="Enter your name";
document.dataform_getcall.S_name.value="";
document.dataform_getcall.S_lname.value="";
document.dataform_getcall.S_mobile.className='r_bg bdr2_p validate_getcall req_getcall mobile_val_getcall c11_p';
document.dataform_getcall.fullname.className='bdr2_p r_m2 s_icon9_p s_icon5_p r_br icon_datauri validate_getcall req_getcall chars_getcall c11_p';
document.dataform_getcall.S_glusr_id.value="";
document.dataform_getcall.S_organization.value="";
}
}
}
return true;
};
/* new functions for mdc and not me ends here*/
function check_Description_sms()
{
document.zoom_dataform_sms.Description.value = document.zoom_dataform_sms.Description.value.replace(/^\s+|\s+$/g,"");
if(document.zoom_dataform_sms.Description.value == "" || document.zoom_dataform_sms.Description.value == placeholder)
{
document.getElementById("d_s").style.display="block";
document.getElementById("d_s").innerHTML='Kindly describe your requirement.';
document.zoom_dataform_sms.Description.className='clr7_p bdr2_p  h1_p w30_p fnt_p s_icon8_p icon_datauri icon2_p  s_br_p validate_smspopup Desc_err_sms c11_p active_errorsms';
document.getElementById("Description_sms").value = placeholder;
return false;
}
else
{
document.zoom_dataform_sms.Description.className='clr7_p bdr2_p  h1_p w30_p fnt_p s_icon8_p icon_datauri icon2_p  s_br_p validate_smspopup Desc_err_sms';
document.getElementById("d_s").style.display="none";
}
return true;
};
function check_Fullname_sms()
{
if(document.zoom_dataform_sms.fullname.value == "Enter your name:")
{
document.zoom_dataform_sms.fullname.className='bdr2_p m2_p s_icon9_p s_icon5_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms c11_p';
document.getElementById("f_s").style.display="none";
}
else if((document.zoom_dataform_sms.fullname.value != "")  && !(/^\s+$/.test(document.zoom_dataform_sms.fullname.value)) && !(/^[A-Za-z][A-Za-z. ]{0,42}$|^[A-Za-z]\*{3}$/.test(document.zoom_dataform_sms.fullname.value)))
{
document.getElementById("f_s").style.display="block";
document.getElementById("f_s").innerHTML='Please enter valid name.';
document.zoom_dataform_sms.fullname.className='bdr2_p m2_p s_icon9_p s_icon5_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms c11_p active_errorsms';
return false;
}
else if(document.getElementById("fullname_smspopup").value == "")
{
document.getElementById("fullname_smspopup").value="Enter your name:";
document.zoom_dataform_sms.fullname.className='bdr2_p m2_p s_icon9_p s_icon5_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms c11_p';
document.getElementById("f_s").style.display="none";
}
else
{
document.zoom_dataform_sms.fullname.className='bdr2_p m2_p s_icon9_p s_icon5_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms';
document.getElementById("f_s").style.display="none";
}
return true;
};
function open_email(){
        if(document.getElementById('mobile-number_footer').value != "+91")
            {
         document.getElementById('email_field_display').style.display="block";
            $("#footerPopup").addClass("new-ftr-enq"); 
    }else{
              document.getElementById('email_field_display').style.display="none";
            $("#footerPopup").removeClass("new-ftr-enq");
        }
}
function check_Mobile_sms()
{
if(document.zoom_dataform_sms.S_mobile.value != "Enter your mobile:")
{
document.zoom_dataform_sms.S_mobile.value = document.zoom_dataform_sms.S_mobile.value.replace(/\s+/g,"");
}
  document.zoom_dataform_sms.S_mobile.value = document.zoom_dataform_sms.S_mobile.value.replace(/^0+/, "");
var mobile_valid_sms = document.getElementById("txtCountry4").value == "IN" ? (/^(?![2-5])(\d{10}|\d{3}\*{5}\d{2})$/.test(document.zoom_dataform_sms.S_mobile.value)): (/^[0-9]{1,30}$/.test(document.zoom_dataform_sms.S_mobile.value));
if(document.zoom_dataform_sms.S_mobile.value == "Enter your mobile:")
{
document.getElementById("m_s").style.display="block";
document.getElementById("m_s").innerHTML='Please enter your mobile number.';
document.zoom_dataform_sms.S_mobile.className='bg12_p bdr2_p  validate_smspopup req_smspopup mobile_val_smspopup c11_p active_errorsms';
document.zoom_dataform_sms.S_cmobile.className='cnty_isd bg11_p bdr2_p  m2_p s_icon9_p  validate_smspopup req_smspopup mobile_val_smspopup active_errorsms active_sms';
return false;
}
else if(document.zoom_dataform_sms.S_mobile.value == ""){
document.getElementById("S_mobile3").value="Enter your mobile:";
document.getElementById("m_s").style.display="block";
document.getElementById("m_s").innerHTML='Please enter your mobile number.';
document.zoom_dataform_sms.S_mobile.className='bg12_p bdr2_p  validate_smspopup req_smspopup mobile_val_smspopup c11_p active_errorsms';
document.zoom_dataform_sms.S_cmobile.className='cnty_isd bg11_p bdr2_p  m2_p s_icon9_p  validate_smspopup req_smspopup mobile_val_smspopup active_errorsms active_sms';
return false;
}
else if(!mobile_valid_sms ){
document.getElementById("m_s").style.display="block";
document.getElementById("m_s").innerHTML='Please enter valid mobile number.';
document.zoom_dataform_sms.S_mobile.className='bg12_p bdr2_p  validate_smspopup req_smspopup mobile_val_smspopup c11_p active_errorsms';
document.zoom_dataform_sms.S_cmobile.className='cnty_isd bg11_p bdr2_p  m2_p s_icon9_p  validate_smspopup req_smspopup mobile_val_smspopup active_errorsms active_sms';
return false;
}
else
{
document.getElementById("m_s").style.display="none";
document.zoom_dataform_sms.S_mobile.className='bg12_p bdr2_p  validate_smspopup req_smspopup mobile_val_smspopup';
document.zoom_dataform_sms.S_cmobile.className=' cnty_isd bg11_p bdr2_p  m2_p s_icon9_p  validate_smspopup req_smspopup mobile_val_smspopup';
}
return true;
};
function check_Fullname_focus_sms(FieldName)
{
if(FieldName.value == 'Enter your name:')
{
FieldName.value = '';
}
FieldName.className='bdr2_p m2_p s_icon9_p s_icon5_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms';
};
function check_Description_focus_sms(FieldName)
{
if(FieldName.value == placeholder)
{
FieldName.value = '';
}
FieldName.className='clr7_p bdr2_p  h1_p w30_p fnt_p s_icon8_p icon_datauri icon2_p  s_br_p validate_smspopup Desc_err_sms';
};
function check_Mobile_focus_sms(FieldName)
{
if(FieldName.value == 'Enter your mobile:' )
{
FieldName.value = '';
}
FieldName.className='bg12_p bdr2_p  validate_smspopup req_smspopup mobile_val_smspopup';
document.zoom_dataform_sms.S_cmobile.className='cnty_isd bg11_p bdr2_p  m2_p s_icon9_p  validate_smspopup req_smspopup mobile_val_smspopup';
};

function check_Email_focus_ask(FieldName,event) {
document.zoom_dataform_sms.S_mobile.value="Enter your mobile:";
document.zoom_dataform_sms.S_mobile.className='bg12_p bdr2_p  validate_smspopup req_smspopup mobile_val_smspopup c11_p';
if(FieldName.value == 'Enter your email:'  )
{
FieldName.value = '';
}
FieldName.className='bdr2_p m2_p s_icon9_p s_icon4_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms';
if(event!=undefined && event.keyCode==13){
if(document.getElementById('SubmitEnq')){document.getElementById('SubmitEnq').focus();}
}
};
function check_Email_ask()
{
if(document.getElementById('ip_email1').style.display =="none" || document.getElementById('formhide_sms').style.display =="none"){
    return true;
}
document.zoom_dataform_sms.S_email.value = document.zoom_dataform_sms.S_email.value.replace(/^\s+|\s+$/g,"");
var x=document.zoom_dataform_sms.S_email.value;
if (x==null || x==""){
document.getElementById("e1").style.display="block";
document.getElementById("e1").innerHTML='Please enter your email.';
document.getElementById("S_email_ask").value="Enter your email:";
document.zoom_dataform_sms.S_email.className='bdr2_p m2_p s_icon9_p s_icon4_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms c11_p active_error2';
document.getElementById("e1").innerHTML='Please enter your email.'
return false;
}
else if (!(/^[A-Za-z0-9][A-Za-z0-9*_.-]*[A-Za-z0-9*]@[A-Za-z0-9*]+([.-]?[A-Za-z0-9*]+)*\.[A-Za-z]{2,6}(.[A-Za-z]{0,4})?$/.test(document.zoom_dataform_sms.S_email.value))){
document.getElementById("e1").style.display="block";
if(document.zoom_dataform_sms.S_email.value == "Enter your email:"){
document.zoom_dataform_sms.S_email.className='bdr2_p m2_p s_icon9_p s_icon4_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms c11_p active_error2';
document.getElementById("e1").innerHTML='Please enter your email.'}
else
{
document.zoom_dataform_sms.S_email.className='bdr2_p m2_p s_icon9_p s_icon4_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms active_error2';
document.getElementById("e1").innerHTML='Please enter valid email.';}
return false;
}
else
{
document.getElementById("e1").style.display="none";
}
return true;
};



var submitQuery_sms = 0;
/* popup validations start*/
function check_loginmode_sms()
{
if( im_readCookie("v4iilex") != "" && im_readCookie("ImeshVisitor") != "")
{
$('#usr_login_mode_sms').val(1);
}
else if(im_readCookie("ImeshVisitor") != "")
{
$('#usr_login_mode_sms').val(2);
}
else
{
$('#usr_login_mode_sms').val(3);
}
};

function validate_sms(){
    if(typeof jQuery != undefined){
            try{ check_loginmode_sms();}catch(e){
                console.log(e);
            }
            var descvalue_sms=check_Description_sms();
            var fulnamevalue_sms=check_Fullname_sms();
            var emailvalue_sms=check_Email_ask();
            if (document.zoom_dataform_sms.Description.value == placeholder)
            {
                document.zoom_dataform_sms.Description.value="";
            }
            if (document.zoom_dataform_sms.S_mobile.value == "Enter your mobile:")
            {
                document.zoom_dataform_sms.S_mobile.value="";
            }
            if (document.zoom_dataform_sms.S_email.value == "Enter your email:")
            {
                document.zoom_dataform_sms.S_email.value="";
            }
            var mobilevalue_sms=check_Mobile_sms();
            if(descvalue_sms  && fulnamevalue_sms && mobilevalue_sms && emailvalue_sms)
            {
                if (document.zoom_dataform_sms.fullname.value == "Enter your name:")
                {
                document.zoom_dataform_sms.fullname.value="";
                }
                if((document.zoom_dataform_sms.modref_id.value == '') || (document.zoom_dataform_sms.modref_id.value == 'undefined'))
                {
                document.zoom_dataform_sms.modref_id.value=1559050344;
                document.zoom_dataform_sms.modref_type.value=1;
                }
            if(submitQuery_sms  == 0){
               submitQuery_sms = 1;

               $(".enqload_sms").html("<img src='https://tdw.imimg.com/template-tdw/loading.gif'  alt='Please wait'>");
              $.post($('.zoom_dataform_sms').attr('action'),$('.zoom_dataform_sms').serialize(),function(result){
                  if(result.response == 'OK'){
                    $('.error_notification_sms').html("").hide();
                    $('#dataform_thanku_msg_display_sms').show();
                    $('#dataform_display_sms').hide();
                    $('#cls_sms_btn').removeClass('s_csl_p blow2_p');
                    setTimeout(function(){ fg_hideform_zoom_sms();},2000);
                    $('.enqload_sms').html("");
                    if(result.gluser_id){
                        document.zoom_dataform_sms.S_glusr_id.value = result.gluser_id;
                    }
                }else{
                    msg="* Some error while submitting enquiry.Please try again!!!";
                    $('.error_notification_sms').html(msg).show();
                }
//              if(pname !== undefined && pname == 'sendsms' && document.getElementById('mdccookie_details_sms').style.display == "none"){
//                  document.zoom_dataform_sms.S_email.value = "";
//                  }
                
                if(typeof im_setGlobalCookie_od == "function"){
            im_setGlobalCookie_od('ImeshVisitor', im_makeCookie('zoom_dataform_sms',smspopupcustomElementNamesHash));
                }else{
                setGlobalCookie('ImeshVisitor', makeCookie());
                }

                submitQuery_sms = 0;
                return false;
               },'json');
            }
            return false;
            }
            else
            {
                if(descvalue_sms == false)
                {
                $('#Description_sms').trigger('focus');
                }
                else if(emailvalue_sms == false)
                {
                $('#S_email_ask').trigger('focus');
                }
                else if(mobilevalue_sms == false)
                {
                $('#S_mobile3').trigger('focus');
                }

            return false;
            }
    }
    return false;
};


var smspopupcustomElementNamesHash=new im_elementHash("S_name","S_name","S_lname","S_lname","S_cmobile","S_cmobile","S_phone_country_code","S_phone_country_code","S_organization","S_organization","S_country","S_country","country","country","S_mobile","S_mobile","S_fullname","fullname","S_glusr_id","S_glusr_id","S_email","S_email");
var ajaxprocessing = false;
var mobile_check = false;
var scountry="India";
var sphonecode="+91";
var countryiso="IN";
var scmob;
var sphonecodee;
var submit_flag = false;
var contry="IN";
$(".validate_smspopup.req_smspopup").keypress(function(event){ if(event.keyCode==13 ){  $(this).trigger("change");
// if(pname !== undefined && pname == 'sendemail'){
//   $("#SubmitEnq_email").trigger("click");
// }else{
     $("#SubmitEnq_sms").trigger("click");
// }
return true; } });

            $('#SubmitEnq_sms').click(function(){ $('form[name=zoom_dataform_sms]').trigger("submit"); });
            $('.submit_form_sms').click(function(){ $('form[name=zoom_dataform_sms]').trigger("submit");});
            $('#SubmitEnq_email').click(function(){ $('form[name=zoom_dataform_sms]').trigger("submit"); });
    var prev_val = "";
    var tryajax=0;
    $("#show_sms_popup,#show_sms_popup1,#show_sms_popup2,#show_sms_popup_e,#show_sms_popup_ef").click(function(){
    call_get_head=true;
                if(im_readCookie("ImeshVisitor") != ""){
            call_get_head=false;
            fill_cookies_sms();
        }
        tryajax++;
        if(tryajax <= 1 && call_get_head)
        {
        $.get("cgi/get_head.html", function(result){
                        if(result[0].value){
                sync_country_flag('+'+result[0].data.isd,result[0].data.iso,result[0].value);
                sphonecode = '+'+result[0].data.isd;
                countryiso = result[0].data.iso;
                scountry = result[0].value;
                        }
                }, 'json');
        }
    });

   //  $("#S_email_ask").change(function(){
   //      if(!(/^[A-z0-9][_.A-z0-9-]+@[a-zA-Z0-9]+[\.\-\_]{0,1}[a-zA-Z0-9]+\.[a-zA-Z]{2,6}\.?[a-zA-Z]{0,4}$/.test(document.zoom_dataform_sms.S_email.value))){
   //      }else{
   //      ajaxprocessing = true;
   //      $.post("/cgi/email_autofetch_fill.php ",{"S_email":$(this).val()},function(result){
   //          if(result != ""){

   //              document.zoom_dataform_sms.S_name.value=result[0].S_name;
   //              document.zoom_dataform_sms.S_lname.value=result[0].S_lname;
   //              document.zoom_dataform_sms.fullname.value=result[0].S_name+' '+result[0].S_lname;
   //              document.zoom_dataform_sms.S_country.value=result[0].S_country;
   //              document.zoom_dataform_sms.country.value=result[0].country;
   //              document.zoom_dataform_sms.country_iso.value=result[0].country;
   //              document.zoom_dataform_sms.S_mobile.value=result[0].S_mobile;
   //              document.zoom_dataform_sms.S_cmobile.value='+'+result[0].S_phone_country_code;
   //          document.zoom_dataform_sms.S_phone_country_code.value='+'+result[0].S_phone_country_code;
   //              if((result[0].S_mobile == "") || (result[0].country=="IN" && result[0].S_mobile.length!=10)){
   //                  $("#open_form_email").show();
   //                  document.zoom_dataform_sms.S_mobile.value="Enter your mobile:";
   //                  $('#S_mobile3').trigger('focus');
   //              }else{
   //                  $("#open_form_email").hide();

   //                  if(window.submit_clicked != undefined && window.submit_clicked==1){
   //                      $('form[name=zoom_dataform_sms]').trigger("submit");
   //                  }
   //              }

   //          }else
   //          {
   //          if($("#open_form_email").css("display")=="none"){
   //              document.zoom_dataform_sms.S_name.value="";
   //              document.zoom_dataform_sms.S_lname.value="";
   //              document.zoom_dataform_sms.fullname.value="Enter your name:";
   //              document.zoom_dataform_sms.S_country.value=scountry;
   //              document.zoom_dataform_sms.country.value=countryiso;
   //              document.zoom_dataform_sms.country_iso.value=countryiso;
   //              document.zoom_dataform_sms.S_mobile.value="Enter your mobile:";
   //              document.zoom_dataform_sms.S_phone_country_code.value=sphonecode;
   //              document.zoom_dataform_sms.S_cmobile.value=sphonecode;
   //              sync_country_flag(sphonecode,countryiso,scountry);
   //          }
   //          $('#fullname_smspopup , #S_mobile3').addClass('c11_p');
   //          $("#open_form_email").show();
   // $('#S_mobile3').trigger('focus');
   //          }
   //          ajaxprocessing = false;
   //       },'json');
   //      }
   //  });

    //document.getElementById('Description_sms').value="";
    $('#fullname_smspopup').change(function(){
        var fullname_field = $(this).val().split(' ');
        $('#firstname_smspopup').val(fullname_field[0]);
        fullname_field.shift();
        if(fullname_field.join(' ')){
            $('#lastname_smspopup').val(fullname_field.join(' '));
        }else{
            $('#lastname_smspopup').val(" ");
        }
    });
        $(document).keydown(function(event){ if(event.keyCode==27){ fg_hideform_zoom_sms(); } return true; });
//if(typeof im_getCookieValues=="function"){im_getCookieValues('zoom_dataform_sms',smspopupcustomElementNamesHash);}
function fg_hideform_zoom_sms()
{
    document.getElementById('ffc_blow_up_sms').style.display="none";
    document.getElementById('fgb_blow_sms').style.display="none";
    document.body.style.overflow="auto";
    $('#dataform_thanku_msg_display_sms').hide();
    $('#dataform_display_sms').show();
    $('.error_notification_sms').html("").hide();
    $('.error_notification_s').html("").hide();
    $('#Description_sms','#S_mobile3','#mobile-number','#fullname_smspopup').removeClass('active_errorsms');
    if(im_readCookie("ImeshVisitor") == ""){
        document.zoom_dataform_sms.S_mobile.value="";
        document.zoom_dataform_sms.Description.value="";

    }
    else
    {fill_cookies_sms();}
}
function show_sms_popup()
{
/*   pname = pname1;*/
    document.getElementById('ffc_blow_up_sms').style.display="block";
    document.getElementById('fgb_blow_sms').style.display="block";
    document.body.style.overflow="hidden";


        $('#ffc_blow_up_sms').removeClass('ask_em_p');
        $('#ip_email1').css('display', 'none');
        $('#open_form_email').css('display', 'block');
        document.zoom_dataform_sms.S_reference_text.value="#smspopup-enquiry";
        placeholder = 'Get best quote quickly by sending your requirement through SMS directly';
        $('#Description_sms').val(placeholder).addClass('c11_p').removeClass('active_errorsms');
        $('#sendemail').css('display', 'none');
        $('#smsform').css('display', 'block');

        $('#contact_btn_email').css('display', 'none');
        $('#contact_btn_sms').css('display', 'block');
        document.zoom_dataform_sms.S_email.value = "";




    $('#cls_sms_btn').addClass('s_csl_p blow2_p');
    if(document.getElementById("formhide_sms").style.display !="none"){
    $('#Description_sms').trigger('focus');
    }

    $('#S_mobile3','#mobile-number','#fullname_smspopup').addClass('c11_p');
    $('#mobile-number').removeClass('active_errorsms');
    $('#fullname_smspopup').removeClass('active_errorsms');
    $('#S_mobile3').removeClass('active_errorsms');
    if(im_readCookie("ImeshVisitor") == ""){
    $('#S_mobile3').val('Enter your mobile:').addClass('c11_p');
    $('#S_email_ask').val('Enter your email:').addClass('c11_p');
    }
    else
    {
    document.zoom_dataform_sms.S_mobile.className='bg12_p bdr2_p  validate_smspopup req_smspopup mobile_val_smspopup';
    fill_cookies_sms();
    }
}


function getparamVal1(cookieStr, key)
{
    if( cookieStr > "")
    {
        var val = "|"+cookieStr+"|";
        var pattern = new RegExp(".*?\\|"+key+"=([^|]*).*|.*");
        return val.replace(pattern, "$1");
    }
    else
    {
        return "";
    }
};
function fill_cookies_sms()
{
    if(typeof im_getCookieValues=="function"){im_getCookieValues('zoom_dataform_sms',smspopupcustomElementNamesHash);}
    var pccodee = document.zoom_dataform_sms.S_phone_country_code.value.replace('+', '');
    var countryiso_lower = document.zoom_dataform_sms.country_iso_sms.value.toLowerCase();
    var country_name = $('.country-list').find('li[data-country-code='+countryiso_lower+'_ctry]').find('span').html();
    sync_country_flag('+'+pccodee,countryiso_lower,country_name);
    document.zoom_dataform_sms.country_iso.value = document.zoom_dataform_sms.country_iso_sms.value;
    if(Object.keys(ImeshObject).length != 0){
            if(pname == 'sendemail' && ImeshObject.em == 0){
            document.zoom_dataform_sms.S_mobile.value="Enter your mobile:";
            document.zoom_dataform_sms.S_mobile.className='bg12_p bdr2_p  validate_smspopup req_smspopup mobile_val_smspopup';
            document.zoom_dataform_sms.fullname.value = "Enter your name:";
            document.zoom_dataform_sms.fullname.className='bdr2_p m2_p s_icon9_p s_icon5_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms c11_p';
        }
            if(ImeshObject.fn == 0  && (ImeshObject.ln == 0)){
        document.zoom_dataform_sms.fullname.value = "Enter your name:";
        document.zoom_dataform_sms.fullname.className='bdr2_p m2_p s_icon9_p s_icon5_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms c11_p';
        }
        else
        {
        // document.zoom_dataform_sms.fullname.value = getparamVal1(cookie1, "fn") +' '+ getparamVal1(cookie1, "ln");
        document.zoom_dataform_sms.fullname.className='bdr2_p m2_p s_icon9_p s_icon5_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms';
        }
        if(ImeshObject.em == 0){
        document.zoom_dataform_sms.S_email.value = "Enter your email:";
        document.zoom_dataform_sms.S_email.className='bdr2_p m2_p s_icon9_p s_icon4_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms c11_p';
        }else{
        document.zoom_dataform_sms.S_email.className='bdr2_p m2_p s_icon9_p s_icon4_p s_br_p icon_datauri validate_smspopup req_smspopup chars_pop_sms';
        }
    }
};

/****************************SMS Validations END ********************************/
var ZoomElementNamesHash_footerprd=new im_elementHash("S_name","S_name","S_lname","S_lname","S_email","S_email","S_cmobile","S_cmobile","S_phone_country_code","S_phone_country_code","S_organization","S_organization","S_country","S_country","country","country","S_salute","S_salute","S_mobile","S_mobile","S_fullname","fullname","S_glusr_id","S_glusr_id");
    var ajaxprocessing_footerprd = false;
    var email_check_footerprd = false;
    var scountry="India";
    var sphonecode="+91";
    var countryiso="IN";
    var scmob;
    var contry="IN";
$(document).ready(function(){

         $(".validate_footerprd.req_footerprd").keypress(function(event){ if(event.keyCode==13){  $(this).trigger("blur"); $("#footerPopupSubmit").trigger("click"); return true; } });

    $('.submit_form_footerprd').click(function(){ $('form[name=footerprd_dataform]').trigger("submit");  });
    var prev_val_ftd = "";
    var prev_val_contry_ftd= typeof(document.footerprd_dataform) != "undefined" ? document.footerprd_dataform.S_country.value:'';
    var tryajax_footerprd=0;
    $("#S_email_footerprd").focus(function(){
    tryajax_footerprd++;
    if(tryajax_footerprd <= 1)
    {
    $.get("cgi/get_head.html", function(result){
                    if(result[0].value){
                         scountry=result[0].value;
                         sphonecode='+'+result[0].data.isd;
                         countryiso=result[0].data.iso;
                         scmob ='+'+result[0].data.isd;
                         contry =result[0].data.iso;
                    }

            }, 'json');
    }
    $("#S_email_footerprd").blur(function(){   if(prev_val_ftd == document.footerprd_dataform.S_email.value ){ email_check_footerprd = false;} prev_val_ftd = document.footerprd_dataform.S_email.value;  });
    });
    $("#S_country_footerprd").focus(function(){email_check_footerprd = true; prev_val_contry_ftd=document.footerprd_dataform.S_country.value; });
    $("#S_country_footerprd").blur(function(){   if(prev_val_contry_ftd == document.footerprd_dataform.S_country.value ){ email_check_footerprd = false;} prev_val_contry_ftd = document.footerprd_dataform.S_country.value;  });
//  $("#S_email_footerprd").blur(function(){   if(prev_val_ftd == document.footerprd_dataform.S_email.value ){ email_check_footerprd = false;} prev_val_ftd = document.footerprd_dataform.S_email.value;  });
//  $('#S_email_footerprd').val('Enter your email:');
//  document.footerprd_dataform.S_email.className='m41_p icon_ff icon2_ff  icon0_ff icon_datauri validate_footerprd req_footerprd email_val_footerprd c11_p';
//  fill_cookies_footerprd();
    if(typeof(document.footerprd_dataform) != "undefined"){
    document.getElementById('Description_footerprd').value="Describe your requirement in detail:";
    document.footerprd_dataform.Description.className='footerPopupTextarea';
}
    //$(document).keydown(function(event){ if(event.keyCode==27){ fg_hideform_zoom_footerprd(); } return true; });

//  $('#SubmitEnq').keyup(function(event){ if(event.keyCode==13){if(document.footerprd_dataform.S_email.value==""){$("#Description1").trigger("focus");}return true; } });



$('#fullname_footerprd').change(function(){
        var fullname = $(this).val().split(' ');
        $('#firstname_footerprd').val(fullname[0]);
        fullname.shift();
        if(fullname.join(' ')){
            $('#lastname_footerprd').val(fullname.join(' '));
        }else{
            $('#lastname_footerprd').val(" ");
        }
    });




            $.ajaxSetup({cache: true});
            $.get("../utils.imimg.com/imjsv/js/imjsv.js", {}, function(data){}, 'script');
    if(typeof getCookieValues1 =="function"){ getCookieValues1();}
    if(typeof(document.footerprd_dataform) != "undefined"){
    if(typeof product_style_footerprd =="function" ){
    product_style_footerprd(); }else{
      setTimeout(function(){ product_style_footerprd(); },1000);
    }}
}); 

var cntFlg_footerprd = true;

var trySubmit_footerprd = 0;
function footerprd_checkdatafetch(ele){
    if((!email_check_footerprd)){
        trySubmit_footerprd = 0;
        return  validate_bind_footerprd();
    }else if(trySubmit_footerprd < 4){
        setTimeout(function(){ $(ele).submit();},200);
        trySubmit_footerprd++;
        return false;
    }else{
        return false;
    }
}

/*footer form js starts*/

function check_description_focus_footerprd(FieldName) {
if(FieldName.value == 'Describe your requirement in detail:'  )
{
FieldName.value = '';
}
FieldName.className='footerPopupTextarea';
};
function check_Fullname_focus_footerprd(FieldName) {
if(FieldName.value == 'Enter your name:' )
{
FieldName.value = '';
}
FieldName.className='footerPopupName';
};
function check_Mobile_focus_footerprd(FieldName) {
 if(document.getElementById('mobile-number_footer').value == '+91')
{   
if(FieldName.value == 'Enter your mobile:' )
{
FieldName.value = '';
}
FieldName.className='footerPopupPhone footerPopupPhone_india ';
}};
function check_Email_focus_footerprd(FieldName) {
if(FieldName.value == 'Enter your email:' )
{
FieldName.value = '';
}
FieldName.className='footerPopupEmail';
};
function check_Description_footerprd()
{
document.footerprd_dataform.Description.value = document.footerprd_dataform.Description.value.replace(/^\s+|\s+$/g,"");
if(document.footerprd_dataform.Description.value == "" || document.footerprd_dataform.Description.value == "Describe your requirement in detail:")
{
// document.footerprd_dataform.Description.value = "Describe your requirement in detail:";
document.getElementById("d1_f").style.display="block";
document.getElementById("d1_f").innerHTML='Kindly Describe Your Requirement.';
document.footerprd_dataform.Description.className='footerPopupTextarea';
return false;
}
else
{ 
document.footerprd_dataform.Description.className='footerPopupTextarea';
document.getElementById("d1_f").style.display="none";
}
return true;
};

//Validate the name field
function check_Fullname_footerprd() {
    if(document.footerprd_dataform.fullname.value == "" || document.footerprd_dataform.fullname.value == "Enter your name:") {
        if($('#form_open_footerprd').css('display') !="none") {
            document.getElementById("f1_f").style.display="block";
            document.getElementById("f1_f").innerHTML='Please enter your name';
        }
        document.footerprd_dataform.fullname.className='footerPopupName';
        return false;
    } else {
        document.footerprd_dataform.fullname.value = document.footerprd_dataform.fullname.value.replace(/^\s+|\s+$/g,"");
        
        if(!(/^[A-Za-z][A-Za-z. ]{0,42}$|^[A-Za-z]\*{3}$/.test(document.footerprd_dataform.fullname.value))) {
            if($('#form_open_footerprd').css('display') !="none") {
                document.getElementById("f1_f").style.display="block";
                document.getElementById("f1_f").innerHTML='Please enter a valid name';
            }
            document.footerprd_dataform.fullname.className='footerPopupName';
            return false;
        } else {
            document.getElementById("f1_f").style.display="none";
        }
    }
    
    // if(document.getElementById('footerprd_hide').style.display =="none"){
    //  return true;
    // }
    return true;
};

function check_Email_footerprd()
{
// if(document.getElementById('footerprd_hide').style.display =="none"){
//  return true;
// }
document.footerprd_dataform.S_email.value = document.footerprd_dataform.S_email.value.replace(/^\s+|\s+$/g,"");
var x=document.footerprd_dataform.S_email.value;
if (x==null || x==""){
document.getElementById("e1_f").style.display="block";
document.getElementById("e1_f").innerHTML='Please enter your email.';
document.getElementById("S_email_footerprd").value="";
document.footerprd_dataform.S_email.className='footerPopupEmail';
return false;
}
else if (!(/^[A-Za-z0-9][A-Za-z0-9*_.-]*[A-Za-z0-9*]@[A-Za-z0-9*]+([.-]?[A-Za-z0-9*]+)*\.[A-Za-z]{2,6}(.[A-Za-z]{0,4})?$/.test(document.footerprd_dataform.S_email.value))){
document.getElementById("e1_f").style.display="block";
if(document.footerprd_dataform.S_email.value == ""){
document.footerprd_dataform.S_email.className='footerPopupEmail';
document.getElementById("e1_f").innerHTML=='Please enter your email.';
}
else
{
document.footerprd_dataform.S_email.className='footerPopupEmail';
document.getElementById("e1_f").innerHTML='Please enter valid email.';}
return false;
}
else
{
document.getElementById("e1_f").style.display="none";
document.footerprd_dataform.S_email.className='footerPopupEmail';
}
return true;
};

function check_Mobile_footerprd()
{
if(document.getElementById('mobile-number_footer').value == '+91')
{
if(document.footerprd_dataform.S_mobile.value != "Enter your mobile:")
{
document.footerprd_dataform.S_mobile.value = document.footerprd_dataform.S_mobile.value.replace(/\s+/g,"");
}
document.footerprd_dataform.S_mobile.value = document.footerprd_dataform.S_mobile.value.replace(/^0+/, "");
var mobile_valid_footerprd = document.getElementById("txtCountry_footerprd").value == "IN" ? (/^(?![2-5])(\d{10}|\d{3}\*{5}\d{2})$/.test(document.footerprd_dataform.S_mobile.value)): (/^[0-9]{1,30}$/.test(document.footerprd_dataform.S_mobile.value));
if(document.footerprd_dataform.S_mobile.value == "Enter your mobile:")
{
if($('#form_open_footerprd').css('display') !="none"){
document.getElementById("m1_f").style.display="block";
document.getElementById("m1_f").innerHTML='Please enter valid phone number.';}
document.footerprd_dataform.S_mobile.className='footerPopupPhone footerPopupPhone_india';
return false;
}
else if(document.footerprd_dataform.S_mobile.value == ""){
/*document.getElementById("S_mobile_footerprd").value="Enter your mobile:";*/
if($('#form_open_footerprd').css('display') !="none"){
document.getElementById("m1_f").style.display="block";
document.getElementById("m1_f").innerHTML='Please enter your phone number.';}
document.footerprd_dataform.S_mobile.className='footerPopupPhone footerPopupPhone_india';
return false;
}
else if(!mobile_valid_footerprd ){
if($('#form_open_footerprd').css('display') !="none"){
document.getElementById("m1_f").style.display="block";
document.getElementById("m1_f").innerHTML='Please enter valid phone number.';
}
document.footerprd_dataform.S_mobile.className='footerPopupPhone footerPopupPhone_india';
return false;
}
else
{
document.getElementById("m1_f").style.display="none";
document.footerprd_dataform.S_mobile.className='footerPopupPhone footerPopupPhone_india';
}
return true;
}
else{
 if(document.footerprd_dataform.S_mobile.value != ""){
  document.footerprd_dataform.S_mobile.value = document.footerprd_dataform.S_mobile.value.replace(/^0+/, "");  
 var mobile_valid_footerprd = document.getElementById("txtCountry_footerprd").value == "IN" ? (/^(?![2-5])(\d{10}|\d{3}\*{5}\d{2})$/.test(document.footerprd_dataform.S_mobile.value)): (/^[0-9]{1,30}$/.test(document.footerprd_dataform.S_mobile.value));
 if(!mobile_valid_footerprd){
document.getElementById("m1_f").style.display="block";
document.getElementById("m1_f").innerHTML='Please enter valid phone number.';
return false;
 }
 else{
document.getElementById("m1_f").style.display="none";
return true;
 }
 } 
 else{
  return true;  
 }   
}
};

//Form validation on form submission
function validate_bind_footerprd() {
    var submitQuery_footerprd = 0;

    if(typeof jQuery != undefined) {
        var descvalue_footerprd = check_Description_footerprd();

        if (document.footerprd_dataform.Description.value == "Describe your requirement in detail:") { document.footerprd_dataform.Description.value=""; }
        // if (document.footerprd_dataform.fullname.value == "Enter your name:") { document.footerprd_dataform.fullname.value=""; }
        if (document.footerprd_dataform.S_mobile.value == "Enter your mobile:") { document.footerprd_dataform.S_mobile.value=""; }
        if (document.footerprd_dataform.S_email.value == "Enter your email:") { document.footerprd_dataform.S_email.value=""; }

        var emailvalue_footerprd = "true";
        var mobilevalue_footerprd = "true";
        var fulnamevalue_footerprd = "true";
        
        if(document.getElementById('mobile-number_footer').value == '+91') { mobilevalue_footerprd=check_Mobile_footerprd(); }
        if(document.getElementById('mobile-number_footer').value != '+91') {
            document.getElementById('email_field_display').style.display="block";
            $("#footerPopup").addClass("new-ftr-enq"); 
            emailvalue_footerprd=check_Email_footerprd();
            mobilevalue_footerprd=check_Mobile_footerprd();
            fulnamevalue_footerprd = check_Fullname_footerprd();
        }
        if(descvalue_footerprd && fulnamevalue_footerprd &&  mobilevalue_footerprd && emailvalue_footerprd) {
            var prd ='';

            if((cookie = getCartCookie("CART_SESSION")) > "") {
                var myCart = eval("(" + cookie + ")");
                var p = myCart[0];
                var itemsArr = myCart[0];
                var item_id_code = "";

                if(itemsArr.length > 0) {
                    var cart_details='\n==========================================\n';
                    
                    for(i=0; i< itemsArr.length; i++) {
                            item_id_code = itemsArr[i].item_code == "" ? "" : '('+itemsArr[i].item_code+')';
                            var prd = '('+(i+1)+') '+unescape(itemsArr[i].item_name)+' '+item_id_code+' ';
                            var qty = itemsArr[i].item_quantity;
                            
                            if(qty) { prd = prd; }
                            
                            cart_details = cart_details+prd+'\n';
                    }

                    cart_details=cart_details+'==========================================\n';
                    document.getElementById('footerprd_details').value = cart_details;
                }

                if(prd == '') {
                    document.getElementById('footerprd_details').value = '';
                } else {
                    document.getElementById('footerprd_details').value = '';
                }
            }

            if(submitQuery_footerprd  == 0) {
                submitQuery_footerprd = 1;
                
                $(".enqload_form").html("<img src='https://cws.imimg.com/footerform-loader.gif'  alt='Please wait' width='30' height='30'>");
                //$(".enqload_form").html("<img  src='<?php echo $dataref['centrl_path_tmpl']  ; ?>loading.gif' alt='Please wait'>");
                $.post($('.footerprd_dataform').attr('action'),$('.footerprd_dataform').serialize(),function(result){
                
                //if(result.response == 'OK' && result.gluser_id!=undefined) { document.footerprd_dataform.S_glusr_id.value = result.gluser_id; }
                //if(typeof im_setGlobalCookie_od == "function") { im_setGlobalCookie_od('ImeshVisitor', im_makeCookie('footerprd_dataform',ZoomElementNamesHash_footerprd)); }

                $(".enqload_form").html("");
                
                if(result.response == 'OK'){
                    $('.error_notification_footerprd').html("").hide();
                    $('#footerprd_alert_display').show();
                    $('#footerprd_alert_display_alert').hide();
                    $('#footerPopup').delay(2000).queue(function() {
                        $(this).removeClass('footerPopupOn footerPopup').clearQueue();
                    });
                    $('#page_head').hide();
                    clearValue_footerprd();
                    //setCartCookie1('querysent','enter',4);
                } else {
                    msg="* Some error has occured while submitting enquiry.Please try again!!!";
                    $('.error_notification_footerprd').html(msg).show();
                }

                submitQuery_footerprd = 0;
                return false;
               },'json');
            }

            return false;
        } else {
            if(descvalue_footerprd == false) {
                $('#Description_footerprd').trigger('focus');
            } else if(fulnamevalue_footerprd == false) {
                $('#fullname_footerprd').trigger('focus');
            } else if(emailvalue_footerprd == false) {
                $('#S_email_footerprd').trigger('focus');
            } else {
                $('#S_mobile_footerprd').trigger('focus');
            }

            return false;
        }
    }
    return false;
};

    function fill_cookies_footerprd(){
    document.getElementById('footerprd_alert_display').style.display="none";
    if(typeof im_getCookieValues=="function"){
        im_getCookieValues('footerprd_dataform',ZoomElementNamesHash_footerprd);
    }
    if(Object.keys(ImeshObject).length != 0){
    if(ImeshObject.em == 0){
    $('#S_email_footerprd').val('Enter your email:');
    document.footerprd_dataform.S_email.className='bdr2_p m41_p hi3_p icon_ff icon2_ff  icon0_ff icon_datauri validate_footerprd req_footerprd email_val_footerprd c11_p';
    }
    }
    };
    function clearValue_footerprd(){
        if(document.footerprd_dataform){
            document.footerprd_dataform.Description.value="";
        }

    };
    function product_style_footerprd()
    {
    if(document.footerprd_dataform.S_email.value != "Enter your email:"){
    document.footerprd_dataform.S_email.className='m41_p icon_ff icon2_ff   icon_datauri validate_footerprd req_footerprd email_val_footerprd';
    }
    else
    {
    document.footerprd_dataform.S_email.className='m41_p icon_ff icon2_ff   icon_datauri validate_footerprd req_footerprd email_val_footerprd c11_p';
    }
    document.footerprd_dataform.Description.value="Describe your requirement in detail:";
    };
/*footer form js ends*/

/* New SMS POP UP FORM */
    function im_getCookieValues1(form_name, myElementHashObj, temp_value)
{
    if( (cookie = im_readCookie("iploc")) > "")  
    {
        // if(salute = myElementHashObj.get('S_salute'))
        // {
        //     var sltVal = im_getparamVal(cookie, "slt").replace(/^[\s]+/,'').replace(/[\s]+$/,'').replace(/[\s]{2,}/,' ');

        //     for (var i = eval("document."+form_name +"."+ salute).options.length -1; i > -1; i--) 
        //     {
        //         if ( eval("document."+form_name+"." + salute).options[i].value == sltVal) 
        //         {
        //             eval("document."+form_name +"."+ salute).value = sltVal;
        //         }
        //     }
        // }
    //     var fn='';
    //     var ln='';
    //     var nm='';
    //     if(im_getparamVal(cookie, "fn") != ""){
    //     if(sname = myElementHashObj.get('S_name')  )  {
    //         fn = im_getparamVal(cookie, "fn");
    //         eval("document." +form_name +"."+ sname).value = fn;
    //     }
    // }
    //    if(im_getparamVal(cookie, "ln") !=""){
    //     if(lname = myElementHashObj.get('S_lname')  ) {
    //         ln = " "+im_getparamVal(cookie, "ln");
    //         eval("document." +form_name +"."+ lname).value =ln;
    //     }}
        
    //     if(fullname= myElementHashObj.get('fullname'))  {
    //         eval("document." +form_name +"."+ fullname).value = fn+ln;
    //     }
    //     if(Sorganization = myElementHashObj.get('S_organization'))  {
    //         eval("document." +form_name +"."+ Sorganization).value = im_getparamVal(cookie, "co");
    //     }
    
    //     if(Sphone = myElementHashObj.get('S_phone'))    {
    //         eval("document." +form_name +"."+ Sphone).value = im_getparamVal(cookie, "ph1");
    //     }
    //     if(im_getparamVal(cookie, "phcc") =='91' || im_getparamVal(cookie, "phcc") =='+91'){
    //     if(Smobile = myElementHashObj.get('S_mobile'))  {
    //         eval("document." +form_name +"."+ Smobile).value = im_getparamVal(cookie, "mb1");
    //     }
    //     if(Smobile2 = myElementHashObj.get('S_mobile2'))    {
    //         eval("document." +form_name +"."+ Smobile2).value = im_getparamVal(cookie, "mb2");
    //     }

    // }
    // if(im_getparamVal(cookie, "phcc") !='91' && im_getparamVal(cookie, "phcc") !='+91'){

    //     if(email = myElementHashObj.get('S_email')) {
    //         eval("document." +form_name +"."+ email).value = im_getparamVal(cookie, "em");
    //     }
    //     if(S_email_foreign = myElementHashObj.get('S_email_foreign'))   {
    //         eval("document." +form_name +"."+ S_email_foreign).value = im_getparamVal(cookie, "em");
        
    //     }}
    //     if(web = myElementHashObj.get('Website'))   {
    //         eval("document." +form_name +"."+ web).value = im_getparamVal(cookie, "url");
    //     }
//         if (temp_value == 1){
//             if(myElementHashObj.get('S_country'))   {
//                 eval("document." +form_name +"."+ myElementHashObj.get('S_country')).value = im_getparamVal(cookie, "cn");
//             }
//         }else{
//             if(cnt = myElementHashObj.get('S_country')){
//                 eval("document." +form_name +"."+ cnt).value = im_getparamVal(cookie, "cn");
//             }
//         }
        // if(cntiso = myElementHashObj.get('country'))    {
        //     eval("document." +form_name +"."+ cntiso).value = im_getparamVal(cookie, "iso");
        // }
        // if(Sstreet = myElementHashObj.get('S_streetaddress'))   {
        //     eval("document." +form_name +"."+ Sstreet).value = im_getparamVal(cookie, "ad");
        // }
        // if(Scity = myElementHashObj.get('S_city'))  {
        //     eval("document." +form_name +"."+ Scity).value = im_getparamVal(cookie, "ct");
        // }
        // if(Scity_id = myElementHashObj.get('S_city_id'))    {
        //     eval("document." +form_name +"."+ Scity_id).value = im_getparamVal(cookie, "ctid");
        // }
        // if(Sstate = myElementHashObj.get('S_state'))    {
        //     eval("document." +form_name +"."+ Sstate).value = im_getparamVal(cookie, "st");
        // }
        // if(Sstate_id = myElementHashObj.get('S_state_id'))  {
        //     eval("document." +form_name +"."+ Sstate_id).value = im_getparamVal(cookie, "stid");
        // }
        // if(Spin = myElementHashObj.get('S_pin'))    {
        //     eval("document." +form_name +"."+ Spin).value = im_getparamVal(cookie, "zp");
        // }
        var pccodee =  im_getparamVal(cookie, "gcode");
        var countryiso_lower = im_getparamVal(cookie, "gcniso").toLowerCase();
        var country_name = $('.country-list').find('li[data-country-code='+countryiso_lower+'_ctry]').find('span').html();
//         sync_country_flag(pccodee,countryiso_lower,country_name);
        
        
        setTimeout(function(){sync_country_flag('+'+pccodee,countryiso_lower,country_name);},200);
        // if(sname = myElementHashObj.get('S_name')){
        // if(!fn){    
        //     nm = im_getparamVal(cookie, "nm");
        //     if(nm){
        //     var namearray=nm.split(/\s+/g);
        //     namearray.reverse();        
        //     var firstname;
        //     if(namearray.length == 1)
        //     {firstname=nm;
        //     lastname='';    
        //     }
        //     else {
        //         lastname=namearray.shift(); 
        //         namearray.reverse(); 
        //         firstname=namearray.join(" ");
        //         }
        //     lname = myElementHashObj.get('S_lname');
        //     if(!fn){
        //     eval("document." +form_name +"."+ sname).value =firstname;
        //     }
        //     }
        // }
        // }
        var cookie1 =  im_readCookie("ImeshVisitor");
        if(Sglid = myElementHashObj.get('S_glusr_id'))  {
            eval("document." +form_name +"."+ Sglid).value = im_getparamVal(cookie1, "glid");
        }
        // if(Sfullname = myElementHashObj.get('S_fullname'))  {
        //     nm = im_getparamVal(cookie, "nm");
        //     if(nm){
        //     eval("document." +form_name +"."+ Sfullname).value=nm;
        //     }
        //     else{
        //     fn=im_getparamVal(cookie, "fn");
        //     ln=im_getparamVal(cookie, "ln");
        //     eval("document." +form_name +"."+ Sfullname).value=fn;
        //     }

        // }       
    }
    return true;
}
function check_Email_foreign_focus1(FieldName) {
if(FieldName.value == 'Email:'  )
{
FieldName.value = '';
FieldName.className='bdr2_p bg10_p ft5_p  req_pop mobile_val_pop cn2_p';
}
else
{
FieldName.className='bdr2_p bg10_p ft5_p  req_pop mobile_val_pop cn2_p';
}
};

//Validate user email
function check_Email_foreign1() {
    document.getElementById("S_email_foreign").value  = document.getElementById("S_email_foreign").value.replace(/^\s+|\s+$/g,"");
    var x=document.getElementById("S_email_foreign").value;

    if (x==null || x=="" || x== "Email:"){
        document.getElementById("e1_foreign").style.display="block";
        document.getElementById("e1_foreign").innerHTML='Please enter your email.';
        document.getElementById("S_email_foreign").value="";
        return false;
    } else if (!(/^[A-Za-z0-9][A-Za-z0-9*_.-]*[A-Za-z0-9*]@[A-Za-z0-9*]+([.-]?[A-Za-z0-9*]+)*\.[A-Za-z]{2,6}(.[A-Za-z]{0,4})?$/.test(x))) {
        document.getElementById("e1_foreign").style.display="block";
        if(x == "Email:") {
            document.getElementById("e1_foreign").innerHTML=='Please enter your email.'
            document.getElementById("S_email_foreign").value="";
        } else {
            document.getElementById("e1_foreign").innerHTML='Please enter valid email.';
        }
        return false;
    } else {
        document.getElementById("e1_foreign").style.display="none";
        return true;
    }
};

function check_Mobile1()
{
document.dataform_popup_cws.S_mobile.value = document.dataform_popup_cws.S_mobile.value.replace(/^\s+|\s+$/g,"");
document.dataform_popup_cws.S_mobile.value = document.dataform_popup_cws.S_mobile.value.replace(/^0+/, "");
var mobile_valid = document.getElementById("txtCountry1").value == "IN" ? (/^(?![2-5])(\d{10}|\d{3}\*{5}\d{2})$/.test(document.dataform_popup_cws.S_mobile.value)): (/^[0-9]{1,30}$/.test(document.dataform_popup_cws.S_mobile.value));
if(document.dataform_popup_cws.S_mobile.value == "")
{
document.getElementById("m1").style.display="block";
document.getElementById("m1").innerHTML='Please enter your phone number';
return false;
}
else if(document.dataform_popup_cws.S_mobile.value == ""){
document.getElementById("S_mobile2").value="";
document.getElementById("m1").style.display="block";
document.getElementById("m1").innerHTML='Please enter your phone number';
return false;
}
else if(!mobile_valid ){
document.getElementById("m1").style.display="block";
document.getElementById("m1").innerHTML='Please enter valid phone number';
return false;
}
else
{
document.getElementById("m1").style.display="none";
}
return true;
};

// function check_Mobile_focus_sec(filedname){
// document.dataform_popup_cws.S_mobile_sec.value = document.dataform_popup_cws.S_mobile_sec.value.replace(/^\s+|\s+$/g,"");
// document.dataform_popup_cws.S_mobile_sec.value = document.dataform_popup_cws.S_mobile_sec.value.replace(/^0+/, "");
// var mobile_valid = document.getElementById("txtCountry1").value == "IN" ? (/^[6789]\d{9}$/.test(document.dataform_popup_cws.S_mobile_sec.value)): (/^[0-9]{1,30}$/.test(document.dataform_popup_cws.S_mobile_sec.value));
// if(document.dataform_popup_cws.S_mobile_sec.value == "Mobile:")
// {
// document.getElementById("e1").style.display="block";
// document.getElementById("e1").innerHTML='Please enter your mobile number';
// return false;
// }
// else if(document.dataform_popup_cws.S_mobile_sec.value == ""){
// document.getElementById("S_mobile_sec").value="Mobile:";
// document.getElementById("e1").style.display="block";
// document.getElementById("e1").innerHTML='Please enter your mobile number';
// return false;
// }
// else if(!mobile_valid ){
// document.getElementById("e1").style.display="block";
// document.getElementById("e1").innerHTML='Please enter valid mobile number';
// return false;
// }
// else
// {
// document.getElementById("e1").style.display="none";
// }
// return true;
// 
// }

function check_Mobile_focus_sec(filedname){
document.dataform_popup_cws.S_mobile_sec.value = document.dataform_popup_cws.S_mobile_sec.value.replace(/^\s+|\s+$/g,"");
document.dataform_popup_cws.S_mobile_sec.value = document.dataform_popup_cws.S_mobile_sec.value.replace(/^0+/, "");
var mobile_valid = document.getElementById("txtCountry1").value == "IN" ? (/^(?![2-5])(\d{10}|\d{3}\*{5}\d{2})$/.test(document.dataform_popup_cws.S_mobile_sec.value)): (/^[0-9]{1,30}$/.test(document.dataform_popup_cws.S_mobile_sec.value));
if(document.dataform_popup_cws.S_mobile_sec.value == "Mobile:")
{
document.getElementById("e1").style.display="block";
document.getElementById("e1").innerHTML='Please enter your mobile number';
return false;
}
else if(document.dataform_popup_cws.S_mobile_sec.value == ""){
document.getElementById("S_mobile_sec").value="Mobile:";
document.getElementById("e1").style.display="block";
document.getElementById("e1").innerHTML='Please enter your mobile number';
return false;
}
else if(!mobile_valid ){
document.getElementById("e1").style.display="block";
document.getElementById("e1").innerHTML='Please enter valid mobile number';
return false;
}
else
{
document.getElementById("e1").style.display="none";
}
return true;

}

function validate_bind_zoom_popup1(){
    if(window.location.host.includes('architects-bangalore')){
        console.log("inside valide bind zoom popup form");
    }
    if(typeof jQuery != undefined){
//          var customElementNamesHash=new im_elementHash("S_name","S_name","S_lname","S_lname","S_cmobile","S_cmobile","S_phone_country_code","S_phone_country_code","S_organization","S_organization","country","country","S_salute","S_salute","S_mobile","S_mobile2");
            var focus_tab = 0;
            var count=0;
//          var descvalue=check_Description();
            
            var emailvalue_foreign = 'True';
            
            if(document.dataform_popup_cws.S_phone_country_code.value != "+91")
            {
                var emailvalue_foreign=check_Email_foreign1();
                var namevalue = check_Fullname();
            }    
            if(window.location.host.includes('architects-bangalore')){
                console.log("!!!!wsite----");
            }       
             if(ImeshObject.em != 0 && document.getElementById("txtCountry1").value == "IN" ){ document.dataform_popup_cws.S_email.value=""; }
            if( document.dataform_popup_cws.sc.value != 1)
            {    
                if( document.dataform_popup_cws.S_phone_country_code.value == "+91")
                {  if(window.location.host.includes('architects-bangalore')){
                    console.log("===before checking mobile number");
                }
                   if(check_Mobile1() ){

                    if(window.location.host.includes('architects-bangalore')){
                        console.log("=====after checking mobile number");
                    }
     
                var prd ='';
                if((cookie = getCartCookie("CART_SESSION")) > "")
                {
                    var myCart = eval("(" + cookie + ")");
                    var p = myCart[0];
                    var itemsArr = myCart[0];
                    var item_id_code = "";
                    if(itemsArr.length >0)
                    {
                    var cart_details='\n==========================================\n';
                    for(i=0; i< itemsArr.length; i++)
                    {
                        item_id_code = itemsArr[i].item_code == "" ? "" : '('+itemsArr[i].item_code+')';
                        var prd = '('+(i+1)+') '+unescape(itemsArr[i].item_name)+' '+item_id_code+' ';
                        var qty = itemsArr[i].item_quantity;
                        if(qty)
                        {
                        prd = prd;
                        }
                        cart_details = cart_details+prd+'\n';
                    }
                    cart_details=cart_details+'==========================================\n';
                    document.getElementById('cart_details').value = cart_details;
                    }
                    if(prd == '')
                    {
                    document.getElementById('cart_details').value = '';
                    }
                    else
                    {
                    document.getElementById('cart_details').value = cart_details;
                    }
                }
                if(window.location.host.includes('architects-bangalore')){
                    console.log("$$$$$$$");
                }

            if(submitQuery  == 0){
                if(window.location.host.includes('architects-bangalore')){
                    console.log("===test===");
                }
               submitQuery = 1;
               $(".enqload").html("<img src='https://cws.imimg.com/loading.gif'  alt='Please wait'>");

                $.post($(document.dataform_popup_cws).attr('action'),$(document.dataform_popup_cws).serialize(),function(result){
                     
                if(result.response == 'OK')
                {   
                    if(window.location.host.includes('architects-bangalore')){
                    console.log("enquiry file called !!!");
                }
                    
                    $('#qid').val(result.queryid);
                    $('#query_destination').val(result.query_destination);
                   
                    if(result.mob != '' && result.email != '' && result.S_name != '')
                    {
                        document.getElementById('form_open_email').style.display="block";
                        document.getElementById('fullname').style.display = "none";
                        // document.getElementById("fullname").value=result.S_name ;
                        // document.getElementById("S_email").value=result.email ;
                        // document.getElementById("S_mobile_sec").value=result.mob ;
                        document.getElementById('S_email').style.display = 'none';  
                        document.getElementById('S_mobile_sec').style.display = 'none';
                        document.getElementById('S_mobile_frn').style.display = 'none';
                        document.getElementById('form_mobile_hide').style.display="none";
                        document.dataform_popup_cws.sc.value =1;
                    }
                    else
                    {
                     if( result.S_name != '')
                    {
                        //  document.getElementById("fullname").value=result.S_name ;
                        document.getElementById('form_mobile_hide').style.display="none";
                        document.getElementById('form_open_email').style.display="block";
                        document.dataform_popup_cws.sc.value =1;
                        document.getElementById('fullname').style.display = "none";
                    }
                     if(result.email != '')
                    {
                        
                        document.getElementById('form_open_email').style.display="block";
                        document.dataform_popup_cws.sc.value =1;                        
                        document.getElementById('S_email').style.display = 'none';                      
//                         document.getElementById('form_mobile_hide').style.display="none";
                        //   document.getElementById("S_email").value=result.email ;
                    }
                    if(result.mob != '')
                    {    
                        //  document.getElementById("S_mobile_sec").value=result.mob ;
                        document.getElementById('form_mobile_hide').style.display="none";
                        document.getElementById('form_open_email').style.display="block";
                        document.getElementById('S_mobile_sec').style.display = 'none';
                        document.getElementById('S_mobile_frn').style.display = 'none';
                        document.dataform_popup_cws.sc.value =1;
/*              setTimeout(function(){ $.fn.nicemodal('closeModal');},2000);*/
                    }
                }
                    console.log("==calling newlogin1==");
                    new_loginservice();

                }
                $(".enqload").html("");
                submitQuery = 0;
                count=count+1;
                },'json');
                if(typeof im_setGlobalCookie_od == "function"){
                //im_setGlobalCookie_od('ImeshVisitor', im_makeCookie('dataform_popup_cws',customElementNamesHash));
                }
                return false;
            }
            return false;

            }}
            else
            {  
                if(emailvalue_foreign && namevalue)
                {
                    if(submitQuery  == 0){
                     
               submitQuery = 1;
               $(".enqload").html("<img src='https://cws.imimg.com/loading.gif'  alt='Please wait'>");
                $.post($(document.dataform_popup_cws).attr('action'),$(document.dataform_popup_cws).serialize(),function(result){
                  
                if(result.response == 'OK')
                  {   
                 if(result.gluser_id != ""){
                    $('#qid').val(result.queryid);
                            $('#query_destination').val(result.query_destination);
                     document.getElementById("S_mobile_frn").value= document.getElementById("S_phone_country_code_pop").value;
                    if(result.mob != '' && result.email != '' && result.S_name != '')
                    {
                       document.getElementById('form_open_email').style.display="block";
                       document.getElementById('fullname').style.display = "none";
                       document.getElementById('S_email').style.display = 'none';   
                        document.getElementById('S_mobile_sec').style.display = 'none';
                         document.getElementById('S_mobile_frn').style.display = 'none';
                        document.getElementById('form_mobile_hide').style.display="none";
                        document.dataform_popup_cws.sc.value =1;
                    }
                    else
                    {
                     if( result.S_name != '')
                    {
                        
                        document.getElementById('form_mobile_hide').style.display="none";
                        document.getElementById('form_open_email').style.display="block";
                        document.dataform_popup_cws.sc.value =1;
                        document.getElementById('fullname').style.display = "none";
                    }
                     if(result.email != '')
                    {
                        
                        document.getElementById('form_open_email').style.display="block";
                        document.dataform_popup_cws.sc.value =1;                        
                        document.getElementById('S_email').style.display = 'none';                      
                        document.getElementById('form_mobile_hide').style.display="none";
                    }
                    if(result.mob != '')
                    {
                        document.getElementById('form_mobile_hide').style.display="none";
                        document.getElementById('form_open_email').style.display="block";
                        document.getElementById('S_mobile_sec').style.display = 'none';
                        document.getElementById('S_mobile_frn').style.display = 'none';
                        document.dataform_popup_cws.sc.value =1;
/*              setTimeout(function(){ $.fn.nicemodal('closeModal');},2000);*/
                    }
                 }
              }
               else
               {
                document.getElementById("e1_foreign").style.display="block";
                document.getElementById("e1_foreign").innerHTML="Please check country code";
               }
               console.log("==calling newlogin1==");
                new_loginservice();
                }
                $(".enqload").html("");
                submitQuery = 0;
                count=count+1;
                },'json');
                if(typeof im_setGlobalCookie_od == "function"){
                //im_setGlobalCookie_od('ImeshVisitor', im_makeCookie('dataform_popup_cws',customElementNamesHash));
                }
                return false;
            }
            return false;
                }
        }
        return false;
        }
            else if(document.dataform_popup_cws.sc.value ==1)
            {
            var fullnamevalue;
            if (document.dataform_popup_cws.fullname.value != '' )
            {
                
                var fullnamevalue=check_Fullname(); 
            }
            else
            {
                fullnamevalue='True';
            }
            if (document.dataform_popup_cws.S_email.value != '' && document.dataform_popup_cws.country_iso.value == 'IN')
            {
                
            var emailvalue=check_Email();
            }
            else
            {
                emailvalue='True';
            }
            if (document.dataform_popup_cws.S_mobile_sec.value != '' && document.dataform_popup_cws.country_iso.value != 'IN')
            {
                
            var mobilecheck=check_Mobile_focus_sec();
            }
            else
            {
                mobilecheck='True';
            }
            if(window.location.host.includes('architects-bangalore')){
                console.log("full name value");
                console.log(fullnamevalue);
                console.log("email value");
                console.log(emailvalue);
                console.log("mobilecheck");
                console.log(mobilecheck);

            }
            if(fullnamevalue && emailvalue && mobilecheck)
            {
            if(submitQuery  == 0){
               submitQuery = 1;
               if(window.location.host.includes('architects-bangalore')){
                console.log("before enquiry posted");
            }
               $(".enqload").html("<img src='https://cws.imimg.com/loading.gif'  alt='Please wait'>");
               $.post($(document.dataform_popup_cws).attr('action'), $(document.dataform_popup_cws).serialize(), function(result) {
                console.log('Response:', result); 
                if(result) {
                    console.log(result);
                    if(window.location.host.includes('architects-bangalore')) {
                        console.log("after enquiry posted");
                    }
                    $(".enqload").html("");
                    submitQuery = 0;
                    count = count + 1;
                    document.getElementById('dataform_alert').style.display = "none";
                    document.getElementById('dataform_alert_display').style.display = "block";
                }
            }, 'json')
            // .fail(function(xhr, status, error) {
            //     console.error("AJAX error: " + status + " " + error);
            //     // Optionally, show an alert or update the UI with an error message
            //     alert("There was an error processing your request. Please try again.");
            // });
            
                console.log("====tdw=====");
                if(typeof im_setGlobalCookie_od == "function"){
                //im_setGlobalCookie_od('ImeshVisitor', im_makeCookie('dataform_popup_cws',customElementNamesHash));
                }

                document.dataform_popup_cws.sc.value =1;
                console.log("====amit===");
                 return false;
            }
            console.log("===mdf");
             return false;
            
            }
            }
            else
            {
                $('#S_mobile2').trigger('focus');
                 console.log("===sdljfldf");
            return false;
            }
    }
    console.log("====dsfjdkf");
    return false;
};

function getFremail(){
         var field_val=document.ContactForm.S_email.value;
        if( validateEmail(field_val)){
                
                jQuery('#pop_email').addClass('loadinggif');
               
                if(field_val != ""){
                    var params_request = {  
                       'user_name':field_val,
                       'country_iso':document.getElementById("country_iso_sms").value,
                       'identified':1,
                       'modid':'TDW',
                       'token':'imobile@15061981',
                       'format':'JSON', 
                       'cu':0,
                       'original_referer':window.location.href,
                       'updated_using':'SMS/Email Form'
                   };
                jQuery.post("https://mapi.indiamart.com/wservce/users/login/",params_request,function(result)
                    { jQuery('#pop_email').removeClass('loadinggif');
                    
                    if(result['code'] ==200)
                    { result =result['DataCookie'];
                    
                    if(result.fn != ""){
                    document.ContactForm.S_name.value=result.fn;
                    document.ContactForm.S_lname.value=result.ln;
                    document.ContactForm.fullname.value=result.fn+' '+result.ln;
                    var pPreParent = jQuery("#name").parent('p').children("span")[0];
                    jQuery(pPreParent).removeClass("cwsSmsNamSpan").addClass("text-focused cwsSmsNamSpan");

                }
                else{
                    document.ContactForm.fullname.value='';
                }
                    
                    if(result.mb1 != ""){
                        var html1   =jQuery("#frgnmobile").children("span")[0];
                        if(document.getElementById("cwsSmsMblInput1") ==null){
                        jQuery(html1).after('<input value="" name="" id="smsmobfrn" readonly="" style="font-size:11px;position: relative;width: 50px;left: 17%;border-right: none; type="text"><input  name="S_mobile" id="cwsSmsMblInput1" type="text" class=""  autocomplete="off" tabindex="21"  onfocus="onfocusSMS(this)" onkeyup="validateSMSmobile(this) "  style="width: 173px;border-left: none;"/>');}
                        document.getElementById("cwsSmsMblInput1").value=result.mb1;                
                        $("#cwsSmsSubmitBtn").prop("disabled",false);
                        jQuery('.cwsSmsPup form.cwsSmsFrm .cwsSmsFrmGrp').addClass('visNon');

                    }
                    else if(result.mb1 == ""){
                        var html1   =jQuery("#frgnmobile").children("span")[0];
                            if(document.getElementById("cwsSmsMblInput1") ==null){
                        jQuery(html1).after('<input value="" id="smsmobfrn" name="" readonly="" style="font-size:11px;position: relative;width: 50px;left: 17%;border-right: none; type="text"><input  name="S_mobile" id="cwsSmsMblInput1" type="text" class=""  autocomplete="off" tabindex="21"  onfocus="onfocusSMS(this)" onkeyup="validateSMSmobile(this)" style="width: 173px;border-left: none;"/>');}
                        document.getElementById("frgnmobile").style.display='block';
                        document.getElementById("smsmobfrn").value=document.getElementById("mobile-number").value;
                         document.getElementById("cwsSmsMblInput1").value="";           
                        $("#cwsSmsSubmitBtn").prop("disabled",false);
                        jQuery('.cwsSmsPup form.cwsSmsFrm .cwsSmsFrmGrp').addClass('visNon');
                        
                    }
                        
                    }
                    else
                    {   
                        if(result['message']=='ISO MisMatch'){

                         var parent2= jQuery(".cwsSmsEmailInput").parent("p").children("span")[1]; jQuery(parent2).html("*Please select the correct country").css("display","block");   
                         
                         }
                         else {
                                var html1   =jQuery("#frgnmobile").children("span")[0];
                            if(document.getElementById("cwsSmsMblInput1") ==null){
                        jQuery(html1).after('<input value="" id="smsmobfrn" name="" readonly="" style="font-size:11px;position: relative;width: 50px;left: 17%;border-right: none; type="text"><input  name="S_mobile" id="cwsSmsMblInput1" type="text" class=""  autocomplete="off" tabindex="21"  onfocus="onfocusSMS(this)" onkeyup="validateSMSmobile(this)" style="width: 173px;border-left: none;"/>');}
                        document.getElementById("frgnmobile").style.display='block';
                          document.getElementById("smsmobfrn").value=document.getElementById("mobile-number").value;  
                         document.getElementById("cwsSmsMblInput1").value="";       
                    
                        $("#cwsSmsSubmitBtn").prop("disabled",false);
                        jQuery('.cwsSmsPup form.cwsSmsFrm .cwsSmsFrmGrp').addClass('visNon');
                    }

                    }
                submit_flag=true;
                    },"json");
                }   
               }
               else
               {
                         $("#cwsSmsSubmitBtn").prop("disabled",false);
                        jQuery('.cwsSmsPup form.cwsSmsFrm .cwsSmsFrmGrp').addClass('visNon');
               }
     
    }
        /*Name Count Validation*/
               jQuery('#pop_email').keyup(function() {
                 validateSMSemail(this);
                      
    });  

    function  checkformopen(){
         jQuery("form").each(function(index) {
        if ($(this).attr("name")) {
            popupopen = $(this).attr("name");
           if(popupopen=='footerprd_dataform'){$("#footerPopup.footerPopup").removeClass('footerPopupOn');}
        }
    })
    }  
