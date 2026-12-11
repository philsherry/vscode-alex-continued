/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

//@ts-check
/**
@typedef {import('webpack').Configuration} WebpackConfig
*/

'use strict';

const merge = require('merge-options');
const path = require('node:path');

module.exports = function withDefaults(/**@type WebpackConfig*/ extConfig) {
	/**
	@type WebpackConfig
	*/
	let defaultConfig = {
		// yes, really source maps
		devtool: 'source-map',
		externals: {
			vscode: 'commonjs vscode', // ignored because it doesn't exist
		},
		mode: 'none', // this leaves the source code as close as possible to the original (when packaging we set this to 'production')
		module: {
			rules: [
				{
					exclude: /node_modules/,
					test: /\.ts$/,
					use: [
						{
							// configure TypeScript loader:
							// * enable sources maps for end-to-end source maps
							loader: 'ts-loader',
							options: {
								compilerOptions: {
									sourceMap: true,
								},
							},
						},
					],
				},
			],
		},
		node: {
			__dirname: false, // leave the __dirname-behaviour intact
		},
		output: {
			// all output goes into `dist`.
			// packaging depends on that and this must always be like it
			filename: '[name].js',
			libraryTarget: 'commonjs',
			path: path.join(extConfig.context, 'out'),
		},
		resolve: {
			extensions: ['.ts', '.js'], // support ts-files and js-files
			mainFields: ['module', 'main'],
		},
		target: 'node', // extensions run in a node context
	};

	return merge(defaultConfig, extConfig);
};
