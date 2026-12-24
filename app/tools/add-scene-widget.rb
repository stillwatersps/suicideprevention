# Adds the calm scene widget's file to the iOS project, once. Run on December 22, 2026; kept so the change to the Xcode
# project can be read and repeated. It does nothing if the file is already there.
#
#   GEM_HOME=<a folder with the xcodeproj gem> ruby tools/add-scene-widget.rb     (from app/)
#
# Like tools/add-live-activity.rb, it uses the `xcodeproj` library, and sets no team and no signing identity.
require 'xcodeproj'

path = File.join(__dir__, '..', 'ios', 'App', 'App.xcodeproj')
project = Xcodeproj::Project.open(path)
widget = project.targets.find { |t| t.name == 'TidelightWidget' } or abort('The TidelightWidget target is missing.')
group = project.main_group['TidelightWidget'] or abort('The TidelightWidget group is missing.')
if group.files.any? { |f| f.path == 'TidelightScene.swift' }
  puts 'Already in the project. Nothing changed.'
else
  widget.add_file_references([group.new_file('TidelightScene.swift')])
  project.save
  puts 'Added TidelightScene.swift (widget).'
end
