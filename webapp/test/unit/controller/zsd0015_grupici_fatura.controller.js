/*global QUnit*/

sap.ui.define([
	"com/demiroren/golive/zsd0015grupicifatura/controller/zsd0015_grupici_fatura.controller"
], function (Controller) {
	"use strict";

	QUnit.module("zsd0015_grupici_fatura Controller");

	QUnit.test("I should test the zsd0015_grupici_fatura controller", function (assert) {
		var oAppController = new Controller();
		oAppController.onInit();
		assert.ok(oAppController);
	});

});
