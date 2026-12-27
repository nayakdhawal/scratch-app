#import <Foundation/Foundation.h>
#import <Vision/Vision.h>
#import <AppKit/AppKit.h>

char* ocr_image_path(const char* utf8_path) {
    @autoreleasepool {
        if (@available(macOS 10.15, *)) {
            NSString* filePath = [NSString stringWithUTF8String:utf8_path];
            NSImage* image = [[NSImage alloc] initWithContentsOfFile:filePath];
            if (!image) return NULL;

            CGImageRef cgImage = [image CGImageForProposedRect:NULL context:NULL hints:NULL];
            if (!cgImage) return NULL;

            VNRecognizeTextRequest* req = [[VNRecognizeTextRequest alloc] init];
            req.recognitionLevel = VNRequestTextRecognitionLevelAccurate;
            req.usesLanguageCorrection = YES;

            NSError* err = nil;
            VNImageRequestHandler* handler =
                [[VNImageRequestHandler alloc] initWithCGImage:cgImage options:@{}];
            [handler performRequests:@[req] error:&err];
            if (err) return NULL;

            NSMutableArray<NSString*>* lines = [NSMutableArray array];
            for (VNRecognizedTextObservation* obs in req.results) {
                VNRecognizedText* top = [[obs topCandidates:1] firstObject];
                if (top) [lines addObject:top.string];
            }

            NSString* result = [lines componentsJoinedByString:@"\n"];
            return strdup([result UTF8String]);
        }
        return NULL;
    }
}

void free_ocr_string(char* ptr) {
    free(ptr);
}
